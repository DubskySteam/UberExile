// PoE2 rare and unique items through parsing, stat mapping and the search body. The items are
// synthetic copies of samples published by other tools; the stats are a trimmed real response.
import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import { readFixture } from '../../test-utils/fixtures';
import { defaultTradeOptions, tradeQueryOptions } from './trade-options';
import { buildTradeQuery, defaultTradeRows } from './trade-search';
import { buildStatIndex, tradeFiltersFor } from './trade-stats';

const item = (name: string): ParsedItem => {
  const parsed = parseItem(readFixture('poe2', 'items', `${name}.txt`), 'poe2');
  if (!parsed) throw new Error(`${name} is not an item`);
  return parsed;
};
const stats = buildStatIndex('poe2', JSON.parse(readFixture('poe2', 'trade', 'rec-stats.json')));

describe('PoE2 rare crossbow', () => {
  const crossbow = item('syn-rare-crossbow-advanced');

  it('parses header, requirements and mod sources', () => {
    expect(crossbow).toMatchObject({
      game: 'poe2',
      itemClass: 'Crossbows',
      rarity: 'Rare',
      name: 'Dragon Core',
      baseType: 'Siege Crossbow',
      itemLevel: 82,
      requirements: { level: 79, str: 89, dex: 89 },
      sockets: null,
    });
    expect(crossbow.modifiers.map((m) => m.source)).toEqual([
      'rune',
      'implicit',
      'explicit',
      'explicit',
      'explicit',
      'desecrated',
      'fractured',
      'explicit',
      'explicit',
    ]);
  });

  it('maps mods to PoE2 stats, with or without the leading +', () => {
    const ids = tradeFiltersFor(crossbow, stats).map((f) => [f.text, f.statId, f.value]);
    expect(ids).toEqual([
      ['36% increased Physical Damage', 'rune.stat_1509134228', 36],
      ['Grenade Skills Fire an additional Projectile', 'implicit.stat_1980802737', null],
      ['173% increased Physical Damage', 'explicit.stat_1509134228', 173],
      ['78% increased Physical Damage', 'explicit.stat_1509134228', 78],
      ['+175 to Accuracy Rating', 'explicit.stat_691932474', 175],
      ['Adds 54 to 94 Physical Damage', 'desecrated.stat_1940865751', 74],
      ['25% increased Attack Speed', 'fractured.stat_210067635', 25],
      ['+7 to Level of all Projectile Skills', null, null],
      ['Loads 2 additional bolts', null, null],
    ]);
  });

  it('builds a trade2 search with the category and item level in type_filters', () => {
    const options = { ...defaultTradeOptions(crossbow), ilvl: { enabled: true, min: 82 } };
    const rows = defaultTradeRows(tradeFiltersFor(crossbow, stats), stats);
    const query = buildTradeQuery(crossbow, rows, tradeQueryOptions(crossbow, options));
    expect(query.query.filters).toEqual({
      type_filters: {
        filters: {
          rarity: { option: 'rare' },
          category: { option: 'weapon.crossbow' },
          ilvl: { min: 82 },
        },
      },
    });
    const enabled = query.query.stats[0]?.filters.map((f) => f.id);
    expect(enabled).toContain('desecrated.stat_1940865751');
    expect(enabled).not.toContain('rune.stat_1509134228');
  });
});

describe('PoE2 unique helmet', () => {
  const helmet = item('syn-unique-helmet-advanced');

  it('parses name, base and unique mods, without the flavour text', () => {
    expect(helmet).toMatchObject({
      rarity: 'Unique',
      name: 'Mask of the Sanguimancer',
      baseType: 'Face Mask',
      requirements: { level: 30, dex: 10, int: 10 },
    });
    expect(helmet.modifiers.map((m) => m.text)).toEqual([
      '18% increased Armour, Evasion and Energy Shield',
      '+13 to Strength',
      '+17 to Intelligence',
      '21% increased Critical Hit Chance for Spells',
      'Blood Magic — Unscalable Value',
      '+21 to Evasion Rating',
      '+11 to maximum Energy Shield',
    ]);
  });

  it('searches by name and base with the unique rarity', () => {
    const query = buildTradeQuery(
      helmet,
      [],
      tradeQueryOptions(helmet, defaultTradeOptions(helmet)),
    );
    expect(query.query).toMatchObject({
      name: 'Mask of the Sanguimancer',
      type: 'Face Mask',
      filters: { type_filters: { filters: { rarity: { option: 'unique' } } } },
    });
  });
});

describe('PoE2 rare quiver', () => {
  // Synthetic quiver: PoE2's trade site has no attack speed total, and sending one failed the search.
  const quiver = parseItem(
    [
      'Item Class: Quivers',
      'Rarity: Rare',
      'Test Flight',
      'Fire Quiver',
      '--------',
      'Item Level: 70',
      '--------',
      '+60 to maximum Life',
      '12% increased Attack Speed',
    ].join('\n'),
    'poe2',
  );

  it('searches attack speed as the stat, not as a pseudo total', () => {
    if (!quiver) throw new Error('quiver is not an item');
    const rows = defaultTradeRows(tradeFiltersFor(quiver, stats), stats);
    const enabled = buildTradeQuery(quiver, rows).query.stats[0]?.filters.map((f) => f.id);
    expect(enabled).toEqual(['pseudo.pseudo_total_life', 'explicit.stat_681332047']);
  });
});
