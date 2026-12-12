import { describe, expect, it } from 'vitest';
import { NotImplementedError } from '../errors';
import poe2Data from './data/poe2-map-mods.json';
import { MAP_ITEM_TEXT } from './map-item-text';
import {
  buildMapSearch,
  containingMods,
  MAP_MODS,
  type MapMod,
  type MapModSet,
  mapModFragments,
  POE1_MAP_MODS,
  shortestUniqueFragment,
} from './map-mods';

/** In-game lines carry numbers where the data has `#`. */
const withNumbers = (line: string) => line.replace(/#/g, '23');
const lineMatches = (fragment: string, line: string) =>
  new RegExp(fragment, 'i').test(withNumbers(line));
const modMatches = (fragment: string, mod: MapMod) =>
  mod.lines.some((l) => lineMatches(fragment, l));

describe.each<MapModSet>(['map', 'uber', 'waystone'])('map mod fragments (%s)', (set) => {
  const mods = MAP_MODS[set];
  const fragments = mapModFragments(set);

  it('has data with unique ids', () => {
    expect(mods.length).toBeGreaterThan(30);
    expect(new Set(mods.map((m) => m.id)).size).toBe(mods.length);
  });

  it('gives every mod a fragment', () => {
    expect([...fragments].filter(([, f]) => f === null)).toEqual([]);
  });

  it.each(mods.map((m) => [m.id, m] as const))(
    '%s: fragment matches itself and only mods containing it',
    (_, mod) => {
      const fragment = fragments.get(mod.id) ?? '';
      const containing = new Set(containingMods(mod, mods).map((m) => m.id));
      expect(fragment).not.toMatch(/[\d"|\-\n]/);
      expect(modMatches(fragment, mod)).toBe(true);
      for (const other of mods) {
        if (other.id === mod.id) continue;
        expect(modMatches(fragment, other), other.id).toBe(containing.has(other.id));
      }
    },
  );
});

describe('shortestUniqueFragment', () => {
  const mod = (id: string, ...lines: string[]): MapMod => ({ id, kind: 'prefix', lines });

  it('picks the shortest substring not found elsewhere and skips numbers', () => {
    const a = mod('a', 'Monsters have #% increased Area of Effect');
    const b = mod('b', 'Monsters have #% increased Accuracy');
    expect(shortestUniqueFragment(a, [a, b])).toBe('f');
  });

  it('respects extra text and falls back to a.*b across a number', () => {
    const a = mod('a', 'Monsters have #% increased Area');
    const b = mod('b', 'Players have #% increased Area');
    const c = mod('c', 'Monsters have #% less Damage');
    expect(shortestUniqueFragment(a, [a, b, c])).toBe('m.*i');
    expect(shortestUniqueFragment(b, [a, b, c], ['Players'])).toBe('p.*i');
  });

  it('lets a contained mod match the mods containing it (same effect)', () => {
    const a = mod('a', '#% more Monster Life');
    const b = mod('b', 'Monsters cannot be Stunned', '#% more Monster Life');
    const c = mod('c', 'Monsters have #% more Life Regeneration');
    expect(containingMods(a, [a, b, c]).map((m) => m.id)).toEqual(['b']);
    expect(shortestUniqueFragment(a, [a, b, c])).toBe('e m');
  });

  it('returns null when every line occurs in some other mod', () => {
    const a = mod('a', 'Fire', 'Cold');
    const b = mod('b', 'Fire', 'Ice');
    const c = mod('c', 'Cold', 'Rain');
    expect(shortestUniqueFragment(a, [a, b, c])).toBeNull();
  });
});

describe('buildMapSearch', () => {
  const frag = (id: string) => mapModFragments('map').get(id);

  it('combines avoid as one negated alternation and want as OR', () => {
    const r = buildMapSearch(
      {
        avoid: ['MapMonsterPhysicalReflectionMapWorlds', 'MapPlayerNoLifeESRegenMapWorlds'],
        want: ['MapMonsterFastMapWorlds'],
      },
      'poe1',
    );
    expect(r.query).toBe(
      `"!${frag('MapMonsterPhysicalReflectionMapWorlds')}|${frag('MapPlayerNoLifeESRegenMapWorlds')}" ${frag('MapMonsterFastMapWorlds')}`,
    );
  });

  it('ANDs wanted mods by default and ORs them with wantMode any', () => {
    // User report: wanting "avoid Poison, Impale, and Bleeding" + "Buffs expire faster" must
    // only highlight maps with both (PoeRegEx: `^buffs son`).
    const want = ['MapMonstersAvoidPoisonBleedBlindMapWorlds', 'MapPlayersBuffsExpireFaster'];
    const [a, b] = want.map(frag);
    expect(buildMapSearch({ want }, 'poe1').query).toBe(`${a} ${b}`);
    expect(buildMapSearch({ want, wantMode: 'any' }, 'poe1').query).toBe(`"${a}|${b}"`);
  });

  it('supports wantMode all, min quantity and ignores unknown ids', () => {
    const r = buildMapSearch(
      { want: ['MapHexproofMapWorlds', 'nope'], wantMode: 'all', minQuantity: 80 },
      'poe1',
    );
    expect(r.query).toBe(`${frag('MapHexproofMapWorlds')} "tity: \\+([1-9]..|9.|8.)%"`);
    const quantity = new RegExp(r.query.slice(r.query.indexOf('"') + 1, -1), 'i');
    expect(quantity.test('Item Quantity: +95%')).toBe(true);
    expect(quantity.test('Item Quantity: +79%')).toBe(false);
    expect(r.unmatched).toEqual(['nope']);
  });

  it('reports mods the query also hits because they contain a selected mod', () => {
    const r = buildMapSearch({ avoid: ['MapMonsterLifeMapWorlds'] }, 'poe1');
    expect(r.query).toBe(`"!${frag('MapMonsterLifeMapWorlds')}"`);
    expect(r).toMatchObject({ unmatched: [], alsoMatches: ['MapMonsterCannotBeStunnedMapWorlds'] });
    const both = buildMapSearch(
      { avoid: ['MapMonsterLifeMapWorlds', 'MapMonsterCannotBeStunnedMapWorlds'] },
      'poe1',
    );
    expect(both.alsoMatches).toEqual([]);
  });

  // Typical selections stay far below the 250-char PoE1 limit (verified 2026-11-21).
  const avoid = [
    'MapMonsterPhysicalReflectionMapWorlds',
    'MapMonsterElementalReflectionMapWorlds',
    'MapPlayerNoLifeESRegenMapWorlds',
    'MapPlayerMaxResistsMapWorlds',
    'MapPlayerReducedRegenMapWorlds',
    'MapMonsterLifeLeechImmunityMapWorlds',
  ];

  it('keeps typical selections under the limit', () => {
    expect(buildMapSearch({ avoid }, 'poe1').fits).toBe(true);
    expect(buildMapSearch({ avoid: avoid.slice(0, 3), minQuantity: 70 }, 'poe1').fits).toBe(true);
  });

  it('reports when a selection is too long', () => {
    const everything = POE1_MAP_MODS.map.map((m) => m.id);
    // Avoiding every mod alone still fits; wanting + avoiding everything does not.
    expect(buildMapSearch({ avoid: everything }, 'poe1').fits).toBe(true);
    const r = buildMapSearch({ avoid: everything, want: everything, minQuantity: 70 }, 'poe1');
    expect(r.fits).toBe(false);
    expect(r.length).toBe(r.query.length);
  });

  it('searches PoE2 waystones by their own mods, without quantity thresholds yet', () => {
    const r = buildMapSearch({ avoid: ['MapPlayerMaximumResists'] }, 'poe2');
    const fragment = mapModFragments('waystone').get('MapPlayerMaximumResists');
    expect(r.query).toBe(`"!${fragment}"`);
    expect(() => buildMapSearch({ minQuantity: 50 }, 'poe2')).toThrow(NotImplementedError);
    expect(() => buildMapSearch({ set: 'map' }, 'poe2')).toThrow(/not a poe2 set/);
    expect(() => buildMapSearch({ set: 'waystone' }, 'poe1')).toThrow(/not a poe1 set/);
  });
});

describe('PoE2 waystone data', () => {
  const mods = MAP_MODS.waystone;

  it('has the 1.0 prefixes and suffixes with reward lines split off', () => {
    expect(mods.filter((m) => m.kind === 'prefix')).toHaveLength(14);
    expect(mods.filter((m) => m.kind === 'suffix')).toHaveLength(18);
    expect(poe2Data.rewardLines).toContain('#% more Waystones found in Area');
    for (const m of mods) expect(m.lines.join('\n')).not.toMatch(/found in (this )?Area|[[\]]/);
  });

  it('guards reward lines, waystone names and headers', () => {
    const text = MAP_ITEM_TEXT.waystone;
    for (const line of [...poe2Data.rewardLines, ...poe2Data.waystoneNames]) {
      expect(text).toContain(line);
    }
    expect(text).toEqual(expect.arrayContaining(['Waystone Drop Chance: #%', 'Item Rarity: #%']));
  });
});

describe('PoE2 tablet data', () => {
  const mods = MAP_MODS.tablet;
  const fragments = mapModFragments('tablet');

  it('has the 1.0 mods of every tablet type in one set', () => {
    expect(mods.filter((m) => m.kind === 'prefix')).toHaveLength(13);
    expect(mods.filter((m) => m.kind === 'suffix')).toHaveLength(73);
    const has = (text: string) => mods.some((m) => m.lines.some((l) => l.includes(text)));
    for (const type of ['Breach', 'Expedition', 'Delirium', 'Ritual', 'Map Bosses', 'Abyss']) {
      expect(has(type), type).toBe(true);
    }
    // Weighted 0 on every tablet: never rolls.
    expect(mods.map((m) => m.id)).not.toContain('TowerRareAdditionalModChance');
    for (const m of mods) expect(m.lines.join('\n')).not.toMatch(/[[\]()]|\d/);
  });

  it('has no fragment only for lines that sit inside a longer one', () => {
    // "Monsters have #% increased Effectiveness" is part of the Abyss line, and "Azmeri Spirit"
    // of "Azmeri Spirits": no substring tells them apart.
    const none = [...fragments].filter(([, f]) => f === null).map(([id]) => id);
    expect(none.sort()).toEqual(['MapAdditionalAzmeriWisp', 'MapMonsterEffectiveness']);
  });

  it('keeps fragments unique across tablet types', () => {
    // A Breach search must not light up a Ritual tablet in the same stash.
    for (const [id, fragment] of fragments) {
      if (fragment === null) continue;
      const hits = mods.filter((m) => m.lines.some((l) => lineMatches(fragment, l)));
      const containing = containingMods(mods.find((m) => m.id === id) as MapMod, mods);
      expect(hits.length, `${id}: ${fragment}`).toBe(1 + containing.length);
    }
  });

  it('guards tablet names and implicit lines', () => {
    const text = MAP_ITEM_TEXT.tablet;
    expect(text).toEqual(expect.arrayContaining(['Breach Tablet', '# uses remaining']));
    expect(text).toContain('Adds an Otherworldy Breach to a Map');
  });

  it('builds a tablet search', () => {
    const shrine = mods.find((m) => m.lines[0] === 'Map contains an additional Shrine');
    expect(shrine).toBeDefined();
    const s = buildMapSearch({ set: 'tablet', want: [shrine?.id ?? ''] }, 'poe2');
    expect(s.query).not.toBe('');
    expect(s.unmatched).toEqual([]);
  });
});

describe.each<MapModSet>(['map', 'uber', 'waystone', 'tablet'])('item text (%s)', (set) => {
  it('is never matched by a fragment', () => {
    for (const [id, fragment] of mapModFragments(set)) {
      if (fragment === null) continue;
      for (const line of MAP_ITEM_TEXT[set]) {
        expect(lineMatches(fragment, line), `${id}: ${line}`).toBe(false);
      }
    }
  });
});
