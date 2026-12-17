// Architecture boundaries as pure functions over a file map, so
// every rule is unit-tested. scripts/check-boundaries.mjs feeds it the real files.
import { posix } from 'node:path';
import { findCode, findImports } from './imports.mjs';

const SRC = 'apps/desktop/src/';
const DOMAIN = 'packages/domain/src/';
const EXTS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

/** Core groups the overlay window may load. Everything else in core/ is main-window only. */
export const OVERLAY_SAFE_CORE = [
  'diagnostics',
  'ipc',
  'net',
  'project',
  'sync',
  'theme',
  'widgets',
  'stash-highlight',
  'session',
];
/** Module that owns the HTTP plugin and the shared rate limiter. */
export const HTTP_OWNER = `${SRC}core/net/`;
export const OVERLAY_ENTRY = `${SRC}overlay.tsx`;

export const isTest = (f) => /\.test\.tsx?$/.test(f) || f.includes('/test-utils/');

/** Resolves a specifier to a repo-relative file in `files`, a directory-ish path, or the bare name. */
export function resolveSpec(from, spec, files) {
  let base = null;
  if (spec.startsWith('@/')) base = SRC + spec.slice(2);
  else if (spec.startsWith('.')) base = posix.normalize(posix.join(posix.dirname(from), spec));
  else if (spec === '@uberexile/domain') base = `${DOMAIN}index`;
  else if (spec.startsWith('@uberexile/domain/'))
    base = DOMAIN + spec.slice('@uberexile/domain/'.length);
  if (base === null) return { path: spec, bare: true };
  if (files.has(base)) return { path: base, bare: false };
  for (const ext of EXTS) if (files.has(base + ext)) return { path: base + ext, bare: false };
  return { path: base, bare: false };
}

const featureOf = (p) => /^apps\/desktop\/src\/features\/([^/]+)/.exec(p)?.[1] ?? null;
const coreGroupOf = (p) => /^apps\/desktop\/src\/core\/([^/.]+)/.exec(p)?.[1] ?? null;
const inShells = (p) => p.startsWith(`${SRC}shells/`);

/** Rules on single imports: (file, import, resolved target) → message | null. */
const IMPORT_RULES = [
  (f, _i, t) => {
    const own = featureOf(f);
    if (!own) return null;
    const other = featureOf(t);
    if ((other && other !== own) || inShells(t))
      return 'features must not import other features or shells/ (shared code goes to core/ or shared/)';
    return null;
  },
  (f, _i, t) =>
    /^apps\/desktop\/src\/(core|shared)\//.test(f) && (featureOf(t) || inShells(t))
      ? 'core/ and shared/ must not import features/ or shells/'
      : null,
  (f, _i, t) =>
    f.startsWith(`${SRC}shared/`) && t.startsWith(`${SRC}core/`)
      ? 'shared/ must not import core/ (shared = presentational and pure helpers)'
      : null,
  (f, i) =>
    f.startsWith(SRC) &&
    !f.startsWith(`${SRC}core/ipc/`) &&
    i.spec === '@tauri-apps/api/core' &&
    /\binvoke\b/.test(i.clause)
      ? 'use typed commands from @/core/ipc instead of invoke()'
      : null,
  (f, _i, t) =>
    f.startsWith(DOMAIN) &&
    !isTest(f) &&
    (/^(react|react-dom|zustand|@tanstack\/|@tauri-apps\/|node:)/.test(t) || t.startsWith('apps/'))
      ? 'packages/domain must stay pure (no react, tauri, zustand, node: or app imports)'
      : null,
  (f, _i, t) =>
    f.startsWith(SRC) && !isTest(f) && t.startsWith('node:')
      ? 'app code must not import node: modules (tests only)'
      : null,
  (f, _i, t) =>
    f.startsWith(SRC) && !f.startsWith(HTTP_OWNER) && t === '@tauri-apps/plugin-http'
      ? 'HTTP only via @/core/net (shared rate limiter + User-Agent)'
      : null,
  // Deep imports: core groups are used through `@/core/<group>` or `@/core/<group>/main` only.
  (f, _i, t) => {
    const g = coreGroupOf(t);
    if (!g || isTest(f) || coreGroupOf(f) === g) return null;
    if (/^apps\/desktop\/src\/core\/[^/]+\/(index|main)\.tsx?$/.test(t)) return null;
    return `deep import into core/${g}: use '@/core/${g}' (or '@/core/${g}/main')`;
  },
  // Shells reach features only through their entry files.
  (f, i) => {
    const m = /^@\/features\/([^/]+)(?:\/(.+))?$/.exec(i.spec);
    if (!m || !inShells(f) || isTest(f)) return null;
    if (f.startsWith(`${SRC}shells/main/`) && m[2] === undefined) return null;
    if (f.startsWith(`${SRC}shells/overlay/`) && m[2] === 'overlay') return null;
    return `shells import features only via '@/features/<id>' (main) or '@/features/<id>/overlay' (overlay)`;
  },
];

/** Why `path` must not be loaded by the overlay window, or null when it may. */
export function overlayForbidden(path) {
  if (path.startsWith(DOMAIN)) return null;
  if (!path.startsWith(SRC)) return null;
  const rest = path.slice(SRC.length);
  if (rest === 'overlay.tsx' || rest.startsWith('shells/overlay/') || rest.startsWith('shared/'))
    return null;
  if (rest.startsWith('shells/')) return 'main shell';
  const group = coreGroupOf(path);
  if (group) {
    if (/^core\/[^/]+\/main\.tsx?$/.test(rest)) return `core/${group}/main (main window only)`;
    return OVERLAY_SAFE_CORE.includes(group) ? null : `core/${group} (main window only)`;
  }
  if (rest.startsWith('core/')) return 'core (main window only)';
  const feature = featureOf(path);
  if (feature) {
    const inner = rest.slice(`features/${feature}/`.length);
    if (/^(index|store|deps|settings)\.tsx?$/.test(inner)) return `features/${feature}/${inner}`;
    if (inner.startsWith('ui/') && !inner.startsWith('ui/widgets/'))
      return `features/${feature}/${inner}`;
    return null;
  }
  return null;
}

/** Runtime import closure from `entry` (type-only imports are erased by TS, so they don't count). */
export function runtimeClosure(entry, files) {
  const seen = new Map([[entry, null]]);
  const queue = [entry];
  while (queue.length) {
    const from = queue.shift();
    const source = files.get(from);
    if (source === undefined) continue;
    for (const i of findImports(source)) {
      if (i.typeOnly) continue;
      const t = resolveSpec(from, i.spec, files);
      if (t.bare || seen.has(t.path) || !files.has(t.path)) continue;
      seen.set(t.path, from);
      queue.push(t.path);
    }
  }
  return seen; // path → importer
}

/**
 * Import cycles among app files that run at load time. Type-only imports are erased and dynamic
 * `import()` runs later, so neither can leave a module half-initialised; both are ignored.
 * Reports one cycle per strongly connected component, so loops that share files show up one at
 * a time as each is fixed.
 * @returns {{ path: string[], line: number }[]} the shortest cycle per component, as `a → … → a`
 *   with the line of the first import
 */
export function findImportCycles(files) {
  /** @type {Map<string, { to: string, line: number }[]>} */
  const graph = new Map();
  for (const [f, source] of files) {
    if (!f.startsWith(SRC)) continue;
    const edges = [];
    for (const i of findImports(source)) {
      if (i.typeOnly || i.kind === 'dynamic') continue;
      const t = resolveSpec(f, i.spec, files);
      if (!t.bare && t.path.startsWith(SRC) && files.has(t.path))
        edges.push({ to: t.path, line: i.line });
    }
    graph.set(f, edges);
  }

  // Tarjan's strongly connected components (iterative, so deep chains can't overflow the stack).
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const components = [];
  let next = 0;
  for (const root of graph.keys()) {
    if (index.has(root)) continue;
    const work = [{ node: root, edge: 0 }];
    index.set(root, next);
    low.set(root, next++);
    stack.push(root);
    onStack.add(root);
    while (work.length) {
      const frame = work[work.length - 1];
      const edges = graph.get(frame.node) ?? [];
      if (frame.edge < edges.length) {
        const { to } = edges[frame.edge++];
        if (!index.has(to)) {
          index.set(to, next);
          low.set(to, next++);
          stack.push(to);
          onStack.add(to);
          work.push({ node: to, edge: 0 });
        } else if (onStack.has(to)) {
          low.set(frame.node, Math.min(low.get(frame.node), index.get(to)));
        }
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.node, Math.min(low.get(parent.node), low.get(frame.node)));
      if (low.get(frame.node) !== index.get(frame.node)) continue;
      const component = [];
      let n;
      do {
        n = stack.pop();
        onStack.delete(n);
        component.push(n);
      } while (n !== frame.node);
      const selfLoop = (graph.get(n) ?? []).some((e) => e.to === n);
      if (component.length > 1 || selfLoop) components.push(new Set(component));
    }
  }

  // One concrete cycle per component: the shortest path from its first file back to itself.
  return components.map((members) => {
    const start = [...members].sort()[0];
    const prev = new Map();
    const queue = [start];
    let end = null;
    while (queue.length && end === null) {
      const from = queue.shift();
      for (const { to } of graph.get(from) ?? []) {
        if (!members.has(to)) continue;
        if (to === start) {
          end = from;
          break;
        }
        if (prev.has(to)) continue;
        prev.set(to, from);
        queue.push(to);
      }
    }
    const path = [start];
    for (let n = end; n !== start; n = prev.get(n)) path.splice(1, 0, n);
    path.push(start);
    const line = (graph.get(start) ?? []).find((e) => e.to === path[1])?.line ?? 0;
    return { path, line };
  });
}

/** @param files Map<repo-relative posix path, source> @returns string[] `file:line message` */
export function checkBoundaries(files) {
  const out = [];
  for (const [f, source] of files) {
    if (f.endsWith('core/ipc/bindings.ts')) continue;
    for (const i of findImports(source)) {
      const t = resolveSpec(f, i.spec, files).path;
      for (const rule of IMPORT_RULES) {
        const msg = rule(f, i, t);
        if (msg) out.push(`${f}:${i.line} ${msg}`);
      }
    }
    if (f.startsWith(SRC) && !f.startsWith(HTTP_OWNER) && !isTest(f)) {
      for (const line of findCode(source, /(?<![\w.])fetch\s*\(|\bXMLHttpRequest\b/)) {
        out.push(`${f}:${line} no fetch()/XMLHttpRequest in app code; use @/core/net`);
      }
    }
  }
  for (const { path, line } of findImportCycles(files)) {
    const short = path.map((p) => p.slice(SRC.length));
    out.push(`${path[0]}:${line} runtime import cycle: ${short.join(' → ')}`);
  }
  if (files.has(OVERLAY_ENTRY)) {
    for (const [path, importer] of runtimeClosure(OVERLAY_ENTRY, files)) {
      const why = overlayForbidden(path);
      if (why)
        out.push(`${importer}:0 overlay window loads ${path} (${why}); keep it overlay-safe`);
    }
  }
  return out;
}
