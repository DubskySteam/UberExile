// Vite build manifest helpers for the overlay size budget.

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
