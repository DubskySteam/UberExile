#!/usr/bin/env node
// Simulates the game writing Client.txt, so log-driven features can be tested without PoE.
//   pnpm sim:log <scenario|file> [--out .dev/Client.txt] [--delay 600] [--game poe1]
// <scenario> = packages/domain/fixtures/<game>/logs/scenarios/<scenario>.txt
// Scenario lines are messages without the prefix; "[DEBUG] msg" writes a DEBUG line; "#" = comment.
// In the app: Dev panel → "Use .dev/Client.txt", then run this.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: join(root, '.dev/Client.txt') },
    delay: { type: 'string', default: '600' },
    game: { type: 'string', default: 'poe1' },
  },
});

const scenarioDir = join(root, 'packages/domain/fixtures', values.game, 'logs/scenarios');
const name = positionals[0];
if (!name) {
  const available = existsSync(scenarioDir)
    ? readdirSync(scenarioDir).map((f) => f.replace(/\.txt$/, ''))
    : [];
  console.error(`usage: pnpm sim:log <scenario|file> [--out path] [--delay ms] [--game poe1|poe2]`);
  console.error(`scenarios (${values.game}): ${available.join(', ') || '(none)'}`);
  process.exit(1);
}

const file = existsSync(name) ? name : join(scenarioDir, `${name}.txt`);
if (!existsSync(file)) {
  console.error(`scenario not found: ${file}`);
  process.exit(1);
}

const messages = readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim() && !l.startsWith('#'));

mkdirSync(dirname(values.out), { recursive: true });
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) =>
  `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const start = Date.now();

for (const msg of messages) {
  const debug = msg.startsWith('[DEBUG] ');
  const text = debug ? msg.slice(8) : msg;
  const line = `${stamp(new Date())} ${Date.now() - start + 1000} 5f3e9a1c [${debug ? 'DEBUG' : 'INFO'} Client 4242] ${text}`;
  appendFileSync(values.out, `${line}\r\n`, 'utf8');
  console.log(`+ ${text}`);
  await sleep(Number(values.delay));
}
console.log(`appended ${messages.length} line(s) to ${values.out}`);
