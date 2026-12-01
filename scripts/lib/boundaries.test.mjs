import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkBoundaries, findImportCycles, overlayForbidden, resolveSpec } from './boundaries.mjs';

const S = 'apps/desktop/src/';
const check = (entries) => checkBoundaries(new Map(Object.entries(entries)));
const has = (out, re) => out.some((l) => re.test(l));

describe('resolveSpec', () => {
  const files = new Map([
    [`${S}core/theme/index.ts`, ''],
    [`${S}shared/ui/Button.tsx`, ''],
    ['packages/domain/src/game/index.ts', ''],
  ]);
  it('resolves aliases, relative paths, index files and the domain package', () => {
    assert.equal(
      resolveSpec(`${S}main.tsx`, '@/core/theme', files).path,
      `${S}core/theme/index.ts`,
    );
    assert.equal(
      resolveSpec(`${S}shared/ui/index.ts`, './Button', files).path,
      `${S}shared/ui/Button.tsx`,
    );
    assert.equal(
      resolveSpec(`${S}main.tsx`, '@uberexile/domain/game', files).path,
      'packages/domain/src/game/index.ts',
    );
    assert.deepEqual(resolveSpec(`${S}main.tsx`, 'react', files), { path: 'react', bare: true });
  });
});

describe('checkBoundaries', () => {
  it('passes a clean tree', () => {
    const out = check({
      [`${S}main.tsx`]: "import { MainShell } from '@/shells/main/layout/MainShell';",
      [`${S}shells/main/layout/MainShell.tsx`]: "import { applyTheme } from '@/core/theme';",
      [`${S}core/theme/index.ts`]: 'export const applyTheme = () => {};',
    });
    assert.deepEqual(out, []);
  });

  it('flags a feature importing another feature, also via a multi-line import', () => {
    const out = check({
      [`${S}features/a/store.ts`]: "import {\n  x,\n} from '@/features/b/store';",
      [`${S}features/b/store.ts`]: 'export const x = 1;',
    });
    assert.ok(has(out, /features\/a\/store\.ts:1 features must not import other features/));
  });

  it('flags core importing features or shells', () => {
    const out = check({ [`${S}core/nav/index.ts`]: "import { X } from '@/shells/main/registry';" });
    assert.ok(has(out, /core\/ and shared\/ must not import/));
  });

  it('flags deep imports into another core group but allows index, main and own-group files', () => {
    const out = check({
      [`${S}features/a/store.ts`]: [
        "import { a } from '@/core/settings/schema';",
        "import { b } from '@/core/settings';",
        "import { c } from '@/core/settings/main';",
      ].join('\n'),
      [`${S}core/settings/index.ts`]: "import { d } from './schema';",
      [`${S}core/settings/schema.ts`]: '',
      [`${S}core/settings/main.ts`]: '',
    });
    assert.deepEqual(
      out.filter((l) => l.includes('deep import')),
      [
        `${S}features/a/store.ts:1 deep import into core/settings: use '@/core/settings' (or '@/core/settings/main')`,
      ],
    );
  });

  it('lets shells reach features only through their entry files', () => {
    const out = check({
      [`${S}shells/main/registry.ts`]:
        "import { f } from '@/features/a';\nimport { g } from '@/features/a/store';",
      [`${S}shells/overlay/registry.ts`]: "import { w } from '@/features/a/overlay';",
      [`${S}features/a/index.ts`]: '',
      [`${S}features/a/store.ts`]: '',
      [`${S}features/a/overlay.ts`]: '',
    });
    assert.deepEqual(
      out.map((l) => l.split(' ')[0]),
      [`${S}shells/main/registry.ts:2`],
    );
  });

  it('flags invoke() outside core/ipc, also in a multi-line import', () => {
    const out = check({
      [`${S}features/a/store.ts`]: "import {\n  invoke,\n} from '@tauri-apps/api/core';",
      [`${S}core/ipc/index.ts`]: "import { invoke } from '@tauri-apps/api/core';",
    });
    assert.equal(out.filter((l) => l.includes('invoke')).length, 1);
  });

  it('keeps the domain pure (tests may use node:)', () => {
    const out = check({
      'packages/domain/src/log/parse.ts': "import { readFileSync } from 'node:fs';",
      'packages/domain/src/log/parse.test.ts': "import { readFileSync } from 'node:fs';",
    });
    assert.equal(out.length, 1);
    assert.match(out[0], /parse\.ts:1 packages\/domain must stay pure/);
  });

  it('allows the HTTP plugin and fetch only in core/net; comments do not count', () => {
    const out = check({
      [`${S}core/net/http.ts`]: "import { fetch } from '@tauri-apps/plugin-http';\nfetch(u);",
      [`${S}features/a/store.ts`]: '// fetch(u) is not allowed here\nconst r = fetch(u);',
    });
    assert.deepEqual(out, [
      `${S}features/a/store.ts:2 no fetch()/XMLHttpRequest in app code; use @/core/net`,
    ]);
  });

  it('fails when the overlay closure reaches main-window code', () => {
    const out = check({
      [`${S}overlay.tsx`]: "import { OverlayRoot } from '@/shells/overlay/OverlayRoot';",
      [`${S}shells/overlay/OverlayRoot.tsx`]: "import { w } from '@/features/a/overlay';",
      [`${S}features/a/overlay.ts`]: "import { s } from './store';",
      [`${S}features/a/store.ts`]: "import { load } from '@/core/settings';",
      [`${S}core/settings/index.ts`]: '',
    });
    assert.ok(has(out, /features\/a\/overlay\.ts:0 overlay window loads .*features\/a\/store\.ts/));
    assert.ok(has(out, /overlay window loads .*core\/settings\/index\.ts/));
  });

  it('ignores type-only imports in the overlay closure', () => {
    const out = check({
      [`${S}overlay.tsx`]: "import type { Settings } from '@/core/settings';",
      [`${S}core/settings/index.ts`]: '',
    });
    assert.deepEqual(out, []);
  });
});

describe('findImportCycles', () => {
  const cycles = (entries) => findImportCycles(new Map(Object.entries(entries)));

  it('finds a direct cycle once, with its path and line', () => {
    const found = cycles({
      [`${S}core/a/index.ts`]: "\nimport { b } from '@/core/b';\nexport const a = 1;",
      [`${S}core/b/index.ts`]: "import { a } from '@/core/a';\nexport const b = 2;",
    });
    assert.deepEqual(found, [
      { path: [`${S}core/a/index.ts`, `${S}core/b/index.ts`, `${S}core/a/index.ts`], line: 2 },
    ]);
  });

  it('finds an indirect cycle through barrels and relative imports', () => {
    const found = cycles({
      [`${S}core/game/index.ts`]: "export { x } from './store';",
      [`${S}core/game/store.ts`]: "import { y } from '@/core/log';\nexport const x = y;",
      [`${S}core/log/index.ts`]: "export { y } from './path';",
      [`${S}core/log/path.ts`]: "import { x } from '@/core/game';\nexport const y = () => x;",
      [`${S}core/net/index.ts`]: "import { x } from '@/core/game';",
    });
    assert.equal(found.length, 1);
    assert.deepEqual(
      found[0].path.map((p) => p.slice(S.length)),
      [
        'core/game/index.ts',
        'core/game/store.ts',
        'core/log/index.ts',
        'core/log/path.ts',
        'core/game/index.ts',
      ],
    );
  });

  it('ignores type-only and dynamic imports', () => {
    const found = cycles({
      [`${S}core/a/index.ts`]: "import type { B } from '@/core/b';\nexport type A = 1;",
      [`${S}core/b/index.ts`]:
        "import { type A } from '@/core/a';\nexport const b = () => import('@/core/c');",
      [`${S}core/c/index.ts`]: "import { b } from '@/core/b';",
    });
    assert.deepEqual(found, []);
  });

  it('counts side-effect imports', () => {
    const found = cycles({
      [`${S}core/a/index.ts`]: "import '@/core/b';",
      [`${S}core/b/index.ts`]: "import { a } from '@/core/a';",
    });
    assert.equal(found.length, 1);
  });

  it('reports a self import', () => {
    const found = cycles({
      [`${S}shared/lib/x.ts`]: "import { x } from './x';\nexport const x = 1;",
    });
    assert.deepEqual(found, [{ path: [`${S}shared/lib/x.ts`, `${S}shared/lib/x.ts`], line: 1 }]);
  });

  it('fails the boundary check with the cycle in the message', () => {
    const out = check({
      [`${S}core/a/index.ts`]: "import { b } from '@/core/b';",
      [`${S}core/b/index.ts`]: "import { a } from '@/core/a';",
    });
    assert.ok(
      has(
        out,
        /core\/a\/index\.ts:1 runtime import cycle: core\/a\/index\.ts → core\/b\/index\.ts → core\/a\/index\.ts/,
      ),
    );
  });
});

describe('overlayForbidden', () => {
  it('allows overlay-safe modules and rejects main-window ones', () => {
    for (const ok of [
      `${S}shells/overlay/OverlayRoot.tsx`,
      `${S}shared/ui/Button.tsx`,
      `${S}core/sync/index.ts`,
      `${S}core/theme/themes.ts`,
      `${S}features/a/overlay.ts`,
      `${S}features/a/state.ts`,
      `${S}features/a/ui/widgets/Card.tsx`,
      'packages/domain/src/log/index.ts',
    ])
      assert.equal(overlayForbidden(ok), null, ok);
    for (const bad of [
      `${S}shells/main/layout/MainShell.tsx`,
      `${S}core/settings/index.ts`,
      `${S}core/theme/main.ts`,
      `${S}features/a/index.ts`,
      `${S}features/a/store.ts`,
      `${S}features/a/ui/Page.tsx`,
    ])
      assert.notEqual(overlayForbidden(bad), null, bad);
  });
});
