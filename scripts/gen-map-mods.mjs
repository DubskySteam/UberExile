#!/usr/bin/env node
// Regenerates packages/domain/src/regex/data/poe1-map-mods.json from RePoE exports (per league).
//   pnpm gen:map-mods <dir>   where <dir> holds mods.min.json, base_items.min.json and version.txt
//   downloaded from https://repoe-fork.github.io/ (public game data export).
// Only effect lines are kept: reward lines (pack size, rarity, Atlas drops, "more X found") are
// shared by every mod, and the game seems to show them as map properties (unverified).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'packages/domain/src/regex/data/poe1-map-mods.json');
const dir = process.argv[2];
if (!dir) {
  console.error(
    'usage: pnpm gen:map-mods <dir with mods.min.json, base_items.min.json, version.txt>',
  );
  process.exit(1);
}
const read = (f) => readFileSync(join(dir, f), 'utf8');
const mods = JSON.parse(read('mods.min.json'));
const baseItems = JSON.parse(read('base_items.min.json'));
const gameVersion = read('version.txt').trim();

/** Spawn tags per set. A map only ever rolls mods of one set, so fragments are unique per set. */
const SETS = {
  map: ['low_tier_map', 'mid_tier_map', 'top_tier_map'],
  uber: ['uber_tier_map'],
};
const REWARD_LINES = [
  /^#% increased (Pack size|Rarity of Items found in this Area|Atlas Drops in this Area|Quantity of Items found in this Area)$/i,
  /^#% more .+ found in Area$/i,
];

function cleanLine(line) {
  return line
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/[+-]?\(\d+(\.\d+)?[-–]\d+(\.\d+)?\)/g, '#')
    .replace(/[+-]?\d+(\.\d+)?/g, '#')
    .trim();
}

const sets = {};
const rewardLines = new Set();
for (const [set, tags] of Object.entries(SETS)) {
  const seen = new Map();
  for (const [modId, m] of Object.entries(mods)) {
    if (m.domain !== 'area' || !['prefix', 'suffix'].includes(m.generation_type)) continue;
    if (!m.spawn_weights.some((w) => w.weight > 0 && tags.includes(w.tag.trim()))) continue;
    const all = (m.text ?? '').split('\n').map(cleanLine).filter(Boolean);
    const lines = all.filter((l) => !REWARD_LINES.some((r) => r.test(l)));
    for (const l of all) if (!lines.includes(l)) rewardLines.add(l);
    if (lines.length === 0) {
      console.warn(`skip ${modId}: no effect lines`);
      continue;
    }
    const key = lines.join('\n');
    if (seen.has(key)) continue;
    let id = m.type;
    while ([...seen.values()].some((e) => e.id === id)) id = `${id}_`;
    seen.set(key, { id, kind: m.generation_type, lines });
  }
  sets[set] = [...seen.values()].sort((a, b) => a.id.localeCompare(b.id));
}

const mapNames = [
  ...new Set(
    Object.values(baseItems)
      .filter((b) => b.item_class === 'Map' && b.release_state === 'released')
      .map((b) => b.name),
  ),
].sort();

const data = {
  source: 'RePoE fork export (https://repoe-fork.github.io/) mods.min.json + base_items.min.json',
  gameVersion,
  generated: new Date().toISOString().slice(0, 10),
  note: 'Numbers replaced by #. Reward lines removed from mods and listed in rewardLines.',
  sets,
  rewardLines: [...rewardLines].sort(),
  mapNames,
};
writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(
  `wrote ${out}: ${Object.entries(sets)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(', ')}`,
);
