#!/usr/bin/env node
// Enforces the architecture boundaries. Rules: scripts/lib/boundaries.mjs.
// Output: one line per violation (`file:line rule`), or a single "ok" line. Exit 1 on violations.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBoundaries } from './lib/boundaries.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['apps/desktop/src', 'packages/domain/src'];

function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const files = new Map();
for (const dir of DIRS) {
  for (const abs of walk(join(root, dir))) {
    files.set(relative(root, abs).split(sep).join('/'), readFileSync(abs, 'utf8'));
  }
}

const violations = checkBoundaries(files);
if (violations.length) {
  console.error(violations.join('\n'));
  console.error(`boundaries: ${violations.length} violation(s)`);
  process.exit(1);
}
console.log(`boundaries: ok (${files.size} files)`);
