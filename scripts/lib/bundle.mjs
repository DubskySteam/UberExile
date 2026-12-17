// Vite build manifest helpers for the overlay size budget, and the check that no source map ships.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Files an entry loads at startup: its own chunk plus static imports (dynamic imports excluded). */
export function entryFiles(manifest, entryKey) {
  const entry = manifest[entryKey];
  if (!entry) throw new Error(`manifest has no entry "${entryKey}"`);
  const files = new Set();
  const queue = [entryKey];
  const seen = new Set();
  while (queue.length) {
    const key = queue.shift();
    if (seen.has(key)) continue;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) continue;
    if (chunk.file?.endsWith('.js')) files.add(chunk.file);
    for (const dep of chunk.imports ?? []) queue.push(dep);
  }
  return [...files];
}

/** Total bytes of an entry's startup JS; `size(file)` returns the byte size of a dist file. */
export function entryBytes(manifest, entryKey, size) {
  return entryFiles(manifest, entryKey).reduce((sum, f) => sum + size(f), 0);
}

const MAP_COMMENT = /[#@]\s*sourceMappingURL=/;

/**
 * Source maps that would ship with the app: `.map` files in the built web folder, and JS or CSS
 * files that point at one. The app has no use for them (crash reports carry webview errors as
 * text), and they would hand out the original sources. Paths are relative to `dir`.
 */
export function sourceMapLeaks(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const path = join(d, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.map')) out.push(relative(dir, path));
      else if (/\.(js|css|html)$/.test(entry.name) && MAP_COMMENT.test(readFileSync(path, 'utf8')))
        out.push(`${relative(dir, path)} (sourceMappingURL)`);
    }
  };
  walk(dir);
  return out.sort();
}
