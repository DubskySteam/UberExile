#!/usr/bin/env node
// Writes the project constants from package.json#uberexile into the files that need them.
//   pnpm gen:project          regenerate
//   pnpm gen:project --check  fail if a generated file is out of date (CI)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { targets } from './lib/project.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

try {
  const stale = [];
  for (const t of targets(root)) {
    const file = join(root, t.path);
    const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const expected = t.expected(current);
    if (t.same(current, expected)) continue;
    if (check) {
      stale.push(t.path);
    } else {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, expected);
      console.log(`gen:project: wrote ${t.path}`);
    }
  }
  if (stale.length) {
    console.error(`gen:project: out of date (run \`pnpm gen:project\`):\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
  if (check) console.log('gen:project: ok');
} catch (e) {
  console.error(`gen:project: ${e.message}`);
  process.exit(1);
}
