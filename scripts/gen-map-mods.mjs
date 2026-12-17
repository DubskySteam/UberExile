#!/usr/bin/env node
// Regenerates the map mod data in packages/domain/src/regex/data/ from RePoE exports (per league).
//   pnpm gen:map-mods <dir> [--game poe1|poe2] [--version <game version>]
// <dir> holds mods.min.json and base_items.min.json (plus version.txt, unless --version is given),
// downloaded from https://repoe-fork.github.io/ (public game data export).
//   poe1 (default) → poe1-map-mods.json: map and uber map mods
//   poe2           → poe2-map-mods.json: waystone and tablet mods
// Only effect lines are kept: reward lines (pack size, rarity, Atlas drops, "more X found") are
// shared by every mod, and the game seems to show them as map properties (unverified).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

/** A spawn tag matches a set's tag by name, or a pattern for a family of tags. */
const tagMatches = (tags, tag) =>
  tags.some((t) => (typeof t === 'string' ? t === tag : t.test(tag)));

const GAMES = {
  poe1: {
    file: 'poe1-map-mods.json',
    /**
     * Per set: the mod domain and spawn tags, plus `defaultTagged` for mods with only a `default`
     * spawn tag that still roll on the set's items. Fragments are unique per set.
     */
    sets: {
      map: { domain: 'area', tags: ['low_tier_map', 'mid_tier_map', 'top_tier_map'] },
      uber: { domain: 'area', tags: ['uber_tier_map'] },
    },
    rewardLines: [
      /^#% increased (Pack size|Rarity of Items found in this Area|Atlas Drops in this Area|Quantity of Items found in this Area)$/i,
      /^#% more .+ found in Area$/i,
    ],
    /** Output key → item class whose released base names it lists. */
    names: { mapNames: 'Map' },
    /** Output key → mod domain whose implicit lines it lists. */
    implicits: {},
  },
  poe2: {
    file: 'poe2-map-mods.json',
    sets: {
      waystone: {
        domain: 'area',
        tags: ['map_key_low', 'map_key_medium', 'map_key_high', 'map_key_highest'],
        // Armoured, Evasive and the curse suffixes carry only `default` but roll on waystones.
        defaultTagged: /Waystones found in Area/,
      },
      // Every tablet rolls the `default` mods and each type (Breach, Ritual, ...) adds its own
      // suffixes. One stash holds all types, so they form one set: fragments stay unique across
      // every tablet, not just within a type.
      tablet: { domain: 'tablet', tags: ['default', /^tower_augment_/] },
    },
    // Every waystone mod bundles two or three of these with its effect.
    rewardLines: [
      /^#% more .+ found in Area$/i,
      /^#% more (Pack size|Magic and Rare Monsters|Rarity of Items found in this Area)$/i,
      /^Rare Monsters have #% more chance of Monster Modifiers$/i,
      /^Monsters have #% more Effectiveness$/i,
    ],
    names: { waystoneNames: 'Map', tabletNames: 'TowerAugmentation' },
    // "Adds an Otherworldy Breach to a Map", "# uses remaining" and unique tablet lines.
    implicits: { tabletImplicits: 'tablet' },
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
    .replace(/[+-]?\(-?\d+(\.\d+)?[-–]-?\d+(\.\d+)?\)/g, '#')
    .replace(/[+-]?\d+(\.\d+)?/g, '#')
    .trim();
}

function rollsInSet(m, set) {
  const weighted = m.spawn_weights.filter((w) => w.weight > 0).map((w) => w.tag.trim());
  if (weighted.some((t) => tagMatches(set.tags, t))) return true;
  return (
    set.defaultTagged !== undefined &&
    weighted.includes('default') &&
    set.defaultTagged.test(cleanLine(m.text ?? ''))
  );
}

const linesOf = (m) => (m.text ?? '').split('\n').map(cleanLine).filter(Boolean);

const sets = {};
const rewardLines = new Set();
for (const [name, set] of Object.entries(game.sets)) {
  const seen = new Map();
  for (const [modId, m] of Object.entries(mods)) {
    if (m.domain !== set.domain || !['prefix', 'suffix'].includes(m.generation_type)) continue;
    if (!rollsInSet(m, set)) continue;
    const all = linesOf(m);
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
  sets[name] = [...seen.values()].sort((a, b) => a.id.localeCompare(b.id));
}

const names = Object.fromEntries(
  Object.entries(game.names).map(([key, itemClass]) => [
    key,
    [
      ...new Set(
        Object.values(baseItems)
          .filter((b) => b.item_class === itemClass && b.release_state === 'released')
          .map((b) => b.name),
      ),
    ].sort(),
  ]),
);
const implicits = Object.fromEntries(
  Object.entries(game.implicits).map(([key, domain]) => [
    key,
    [
      ...new Set(
        Object.values(mods)
          .filter((m) => m.domain === domain && m.generation_type === 'unique')
          .flatMap(linesOf),
      ),
    ].sort(),
  ]),
);

const data = {
  source: 'RePoE fork export (https://repoe-fork.github.io/) mods.min.json + base_items.min.json',
  gameVersion,
  generated: new Date().toISOString().slice(0, 10),
  note: 'Numbers replaced by #. Reward lines removed from mods and listed in rewardLines.',
  sets,
  rewardLines: [...rewardLines].sort(),
  ...names,
  ...implicits,
};
writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(
  `wrote ${out}: ${Object.entries(sets)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(', ')}`,
);
