#!/usr/bin/env node
// Regenerates the map mod data in packages/domain/src/regex/data/ from RePoE exports (per league).
//   pnpm gen:map-mods <dir> [--game poe1|poe2] [--version <game version>]
// <dir> holds mods.min.json and base_items.min.json (plus version.txt, unless --version is given),
// downloaded from https://repoe-fork.github.io/ (public game data export).
//   poe1 (default) → poe1-map-mods.json: map and uber map mods
//   poe2           → poe2-waystone-mods.json: waystone mods
// Only effect lines are kept: reward lines (pack size, rarity, Atlas drops, "more X found") are
// shared by every mod, and the game seems to show them as map properties (unverified).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const GAMES = {
  poe1: {
    file: 'poe1-map-mods.json',
    /** Spawn tags per set. A map only ever rolls mods of one set, so fragments are unique per set. */
    sets: { map: ['low_tier_map', 'mid_tier_map', 'top_tier_map'], uber: ['uber_tier_map'] },
    /** Mods with only a `default` spawn tag that still roll on the set's items. */
    defaultTagged: null,
    rewardLines: [
      /^#% increased (Pack size|Rarity of Items found in this Area|Atlas Drops in this Area|Quantity of Items found in this Area)$/i,
      /^#% more .+ found in Area$/i,
    ],
    namesKey: 'mapNames',
  },
  poe2: {
    file: 'poe2-waystone-mods.json',
    sets: {
      waystone: ['map_key_low', 'map_key_medium', 'map_key_high', 'map_key_highest'],
    },
    // Armoured, Evasive and the curse suffixes carry only `default` but roll on waystones.
    defaultTagged: /Waystones found in Area/,
    // Every waystone mod bundles two or three of these with its effect.
    rewardLines: [
      /^#% more .+ found in Area$/i,
      /^#% more (Pack size|Magic and Rare Monsters|Rarity of Items found in this Area)$/i,
      /^Rare Monsters have #% more chance of Monster Modifiers$/i,
      /^Monsters have #% more Effectiveness$/i,
    ],
    namesKey: 'waystoneNames',
  },
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { game: { type: 'string', default: 'poe1' }, version: { type: 'string' } },
});
const dir = positionals[0];
const game = GAMES[values.game];
if (!dir || !game) {
  console.error('usage: pnpm gen:map-mods <dir> [--game poe1|poe2] [--version <game version>]');
  process.exit(1);
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'packages/domain/src/regex/data', game.file);
const read = (f) => readFileSync(join(dir, f), 'utf8');
const mods = JSON.parse(read('mods.min.json'));
const baseItems = JSON.parse(read('base_items.min.json'));
const gameVersion =
  values.version ?? (existsSync(join(dir, 'version.txt')) ? read('version.txt').trim() : null);
if (!gameVersion) {
  console.error('no version.txt in the export: pass --version <game version>');
  process.exit(1);
}

function cleanLine(line) {
  return line
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/[+-]?\(\d+(\.\d+)?[-–]\d+(\.\d+)?\)/g, '#')
    .replace(/[+-]?\d+(\.\d+)?/g, '#')
    .trim();
}

function rollsInSet(m, tags) {
  const weighted = m.spawn_weights.filter((w) => w.weight > 0).map((w) => w.tag.trim());
  if (weighted.some((t) => tags.includes(t))) return true;
  return (
    game.defaultTagged !== null &&
    weighted.includes('default') &&
    game.defaultTagged.test(cleanLine(m.text ?? ''))
  );
}

const sets = {};
const rewardLines = new Set();
for (const [set, tags] of Object.entries(game.sets)) {
  const seen = new Map();
  for (const [modId, m] of Object.entries(mods)) {
    if (m.domain !== 'area' || !['prefix', 'suffix'].includes(m.generation_type)) continue;
    if (!rollsInSet(m, tags)) continue;
    const all = (m.text ?? '').split('\n').map(cleanLine).filter(Boolean);
    const lines = all.filter((l) => !game.rewardLines.some((r) => r.test(l)));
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

const names = [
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
  [game.namesKey]: names,
};
writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(
  `wrote ${out}: ${Object.entries(sets)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(', ')}`,
);
