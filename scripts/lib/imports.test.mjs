import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findCode, findImports, stripComments } from './imports.mjs';

const specs = (src) => findImports(src).map((i) => i.spec);

describe('findImports', () => {
  it('sees every import form', () => {
    const src = [
      "import a from 'default';",
      "import * as ns from 'namespace';",
      "import { b, c as d } from 'named';",
      "import e, { f } from 'mixed';",
      "import 'side-effect';",
      "export { g } from 'reexport';",
      "export * from 'star';",
      "export * as h from 'star-as';",
      "const lazy = () => import('dynamic');",
      'import {',
      '  multi,',
      '  line,',
      "} from 'multi-line';",
    ].join('\n');
    assert.deepEqual(specs(src), [
      'default',
      'namespace',
      'named',
      'mixed',
      'side-effect',
      'reexport',
      'star',
      'star-as',
      'dynamic',
      'multi-line',
    ]);
  });

  it('reports the line of the statement start', () => {
    const src = "// header\n\nimport {\n  a,\n} from 'x';\n";
    assert.equal(findImports(src)[0].line, 3);
  });

  it('marks type-only imports', () => {
    const src = [
      "import type { A } from 'a';",
      "import { type B, type C } from 'b';",
      "import { type D, e } from 'c';",
      "export type { F } from 'd';",
    ].join('\n');
    assert.deepEqual(
      findImports(src).map((i) => [i.spec, i.typeOnly]),
      [
        ['a', true],
        ['b', true],
        ['c', false],
        ['d', true],
      ],
    );
  });

  it('ignores imports inside comments', () => {
    const src =
      "// import a from 'line-comment';\n/* import b from 'block';\n*/\nimport c from 'real';";
    assert.deepEqual(specs(src), ['real']);
  });

  it('keeps the named clause (for the invoke rule)', () => {
    const src = "import {\n  invoke,\n  Channel,\n} from '@tauri-apps/api/core';";
    assert.match(findImports(src)[0].clause, /\binvoke\b/);
  });

  it('does not treat member calls or identifiers ending in import as imports', () => {
    assert.deepEqual(specs("loader.import('x'); reimport('y');"), []);
  });
});

describe('stripComments', () => {
  it('keeps strings that look like comments and keeps line count', () => {
    const src = 'const url = \'https://x.y\'; // note\n/* a\nb */ const z = "/*";';
    const out = stripComments(src);
    assert.ok(out.includes("'https://x.y'"));
    assert.ok(out.includes('"/*"'));
    assert.equal(out.split('\n').length, src.split('\n').length);
    assert.ok(!out.includes('note'));
  });
});

describe('findCode', () => {
  it('matches code but not comments', () => {
    const src = '// fetch(url)\nconst r = fetch(url);\n/* fetch( */';
    assert.deepEqual(findCode(src, /(?<![\w.])fetch\s*\(/), [2]);
  });
});
