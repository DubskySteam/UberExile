import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import { readFixture } from '../../test-utils/fixtures';
import { buildTradeQuery, DEFAULT_MIN_FACTOR, defaultTradeRows } from './trade-search';
import { buildStatIndex, tradeFiltersFor } from './trade-stats';

const index = buildStatIndex(
  'poe1',
  JSON.parse(readFixture('poe1', 'trade', 'rec-stats.json')) as unknown,
);

const item = (lines: string[]): ParsedItem => {
  const parsed = parseItem(lines.join('\n'), 'poe1');
  if (!parsed) throw new Error('fixture is not an item');
  return parsed;
};

/** Synthetic rare gloves shaped like the player report: life, suppression on both an implicit
 * and an explicit, cold damage, a dual attribute and attack speed. */
const GLOVES = item([
  'Item Class: Gloves',
  'Rarity: Rare',
  'Test Grasp',
  'Slink Gloves',
  '--------',
  'Evasion Rating: 520',
  '--------',
  'Item Level: 84',
  '--------',
  '+5% chance to Suppress Spell Damage (implicit)',
  '--------',
  '+95 to maximum Life',
  'Adds 9 to 16 Cold Damage to Attacks',
  '+14% chance to Suppress Spell Damage',
  '+30 to Strength and Dexterity',
  '15% increased Attack Speed',
]);

const rowsFor = (it: ParsedItem) => defaultTradeRows(tradeFiltersFor(it, index), index);

describe('pseudo totals in the default rare search', () => {
  it('searches total life (life + half the strength) and total attack speed instead', () => {
    const rows = rowsFor(GLOVES);
    const by = (id: string) => rows.find((r) => r.statId === id);
    // 95 + 30 / 2 = 110 total life.
    expect(by('pseudo.pseudo_total_life')).toMatchObject({
      source: 'pseudo',
      text: '+110 total maximum Life',
      enabled: true,
      min: Math.floor(110 * DEFAULT_MIN_FACTOR),
    });
    expect(by('pseudo.pseudo_total_attack_speed')).toMatchObject({ enabled: true, min: 12 });
    // Pseudo rows come first; the rows they sum stay visible but unticked.
    expect(rows.slice(0, 4).every((r) => r.source === 'pseudo')).toBe(true);
    expect(by('explicit.stat_3299347043')?.enabled).toBe(false);
    expect(by('explicit.stat_681332047')?.enabled).toBe(false);
    expect(by('explicit.stat_538848803')?.enabled).toBe(false);
  });

  it('offers only totals the stat list has', () => {
    // The site refuses a search with an unknown id, so a missing total keeps its stat row ticked.
    const ids = new Set([...index.ids].filter((id) => id !== 'pseudo.pseudo_total_attack_speed'));
    const rows = defaultTradeRows(tradeFiltersFor(GLOVES, index), { ids });
    expect(rows.some((r) => r.statId === 'pseudo.pseudo_total_attack_speed')).toBe(false);
    expect(rows.find((r) => r.statId === 'explicit.stat_681332047')?.enabled).toBe(true);
    expect(rows.find((r) => r.statId === 'pseudo.pseudo_total_life')?.enabled).toBe(true);
  });

  it('keeps stats without a total as they are', () => {
    const rows = rowsFor(GLOVES);
    expect(rows.find((r) => r.statId === 'explicit.stat_4067062424')?.enabled).toBe(true);
    expect(rows.find((r) => r.statId === 'explicit.stat_3680664274')?.enabled).toBe(true);
    expect(rows.find((r) => r.statId === 'implicit.stat_3680664274')?.enabled).toBe(false);
  });

  it('gives the dual attribute to both attribute totals', () => {
    const rows = rowsFor(GLOVES);
    expect(rows.find((r) => r.statId === 'pseudo.pseudo_total_strength')?.value).toBe(30);
    expect(rows.find((r) => r.statId === 'pseudo.pseudo_total_dexterity')?.value).toBe(30);
  });

  it('builds the query from the pseudo rows', () => {
    const query = buildTradeQuery(GLOVES, rowsFor(GLOVES));
    const ids = query.query.stats[0]?.filters.map((f) => f.id);
    expect(ids).toEqual([
      'pseudo.pseudo_total_life',
      'pseudo.pseudo_total_strength',
      'pseudo.pseudo_total_dexterity',
      'pseudo.pseudo_total_attack_speed',
      'explicit.stat_4067062424',
      'explicit.stat_3680664274',
    ]);
  });

  it('subtracts a negative roll and leaves enchants out of the totals', () => {
    const boots = item([
      'Item Class: Boots',
      'Rarity: Rare',
      'Test Stride',
      'Two-Toned Boots',
      '--------',
      'Item Level: 80',
      '--------',
      '+20% to Fire and Cold Resistances (implicit)',
      '--------',
      '+40% to Fire Resistance',
      '-10% to Cold Resistance',
    ]);
    const rows = rowsFor(boots);
    const value = (key: string) =>
      rows.find((r) => r.statId === `pseudo.pseudo_total_${key}_resistance`)?.value;
    expect(value('fire')).toBe(60);
    expect(value('cold')).toBe(10);
  });

  it('sums an implicit and a crafted roll into the resistance total', () => {
    const ring = item([
      'Item Class: Rings',
      'Rarity: Rare',
      'Test Loop',
      'Two-Stone Ring',
      '--------',
      'Item Level: 80',
      '--------',
      '+12% to Fire and Cold Resistances (implicit)',
      '--------',
      '+30% to Fire Resistance',
      '+10% to all Elemental Resistances',
      '+20% to Lightning Resistance (crafted)',
    ]);
    const rows = rowsFor(ring);
    const value = (key: string) =>
      rows.find((r) => r.statId === `pseudo.pseudo_total_${key}_resistance`)?.value;
    expect(value('fire')).toBe(52);
    expect(value('cold')).toBe(22);
    expect(value('lightning')).toBe(30);
    expect(value('chaos')).toBeUndefined();
    expect(rows.filter((r) => r.source !== 'pseudo').every((r) => !r.enabled)).toBe(true);
  });
});
