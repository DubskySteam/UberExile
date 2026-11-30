import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import type { FetchLike, FetchLikeResponse } from '../../net';
import { RateLimitedError } from '../../net';
import { readFixture } from '../../test-utils/fixtures';
import { TradeError } from './trade-api';
import {
  buildStatIndex,
  fetchTradeStats,
  type TradeStatFilter,
  tradeFiltersFor,
} from './trade-stats';

const STATS = JSON.parse(readFixture('poe1', 'trade', 'rec-stats.json')) as unknown;
const index = buildStatIndex('poe1', STATS);

const item = (text: string): ParsedItem => {
  const parsed = parseItem(text, 'poe1');
  if (!parsed) throw new Error('fixture is not an item');
  return parsed;
};
const fixtureItem = (name: string) => item(readFixture('poe1', 'items', name));

/** Synthetic rare with the given property and mod lines (syn, typed for this test). */
const rare = (itemClass: string, base: string, props: string[], mods: string[]) =>
  item(
    [
      `Item Class: ${itemClass}`,
      'Rarity: Rare',
      'Test Name',
      base,
      '--------',
      ...(props.length ? [...props, '--------'] : []),
      'Item Level: 80',
      '--------',
      ...mods,
    ].join('\n'),
  );

const pick = (filters: TradeStatFilter[], text: string) => {
  const f = filters.find((x) => x.text === text);
  if (!f) throw new Error(`no filter for ${text}`);
  return { statId: f.statId, values: f.values, value: f.value, source: f.source };
};

describe('buildStatIndex', () => {
  it('indexes text stats and skips option stats', () => {
    // 35 entries in the fixture, one of them an option stat.
    expect(index.size).toBe(34);
    expect(index.byKey.get('pseudo|Searing Exarch Implicit Modifier (#)')).toBeUndefined();
  });

  it('throws a typed schema error on an unexpected shape', () => {
    expect(() => buildStatIndex('poe1', { result: 'nope' })).toThrow(TradeError);
    try {
      buildStatIndex('poe1', {});
    } catch (e) {
      expect((e as TradeError).kind).toBe('schema');
    }
  });
});

describe('tradeFiltersFor', () => {
  it('maps every mod of the advanced rare ring (implicit, explicit, added damage, crafted)', () => {
    const filters = tradeFiltersFor(fixtureItem('syn-rare-ring-advanced.txt'), index);
    expect(filters.map((f) => [f.statId, f.value])).toEqual([
      ['implicit.stat_2915988346', 14],
      ['explicit.stat_3299347043', 64],
      ['explicit.stat_3032590688', 6.5],
      ['explicit.stat_2901986750', 12],
      ['crafted.stat_1671376347', 28],
    ]);
    expect(pick(filters, 'Adds 3 to 10 Physical Damage to Attacks').values).toEqual([3, 10]);
  });

  it('uses local defence stats on armour and keeps life and resistances global', () => {
    const filters = tradeFiltersFor(fixtureItem('syn-rare-body-armour.txt'), index);
    expect(pick(filters, '82% increased Armour').statId).toBe('explicit.stat_1062208444');
    expect(pick(filters, '+95 to maximum Life').statId).toBe('explicit.stat_3299347043');
    expect(pick(filters, '+40% to Fire Resistance').statId).toBe('explicit.stat_3372524247');
    expect(pick(filters, '+12% to all Elemental Resistances').source).toBe('implicit');
    expect(filters.every((f) => f.statId !== null)).toBe(true);
  });

  it('uses local attack stats on weapons only', () => {
    const mods = ['Adds 10 to 20 Physical Damage', '12% increased Attack Speed'];
    const sword = tradeFiltersFor(
      rare('One Hand Swords', 'Corsair Sword', ['Attacks per Second: 1.55'], mods),
      index,
    );
    expect(pick(sword, mods[0] ?? '').statId).toBe('explicit.stat_1940865751');
    expect(pick(sword, mods[1] ?? '').statId).toBe('explicit.stat_210067635');

    const gloves = tradeFiltersFor(
      rare('Gloves', 'Titan Gauntlets', ['Armour: 200'], ['12% increased Attack Speed']),
      index,
    );
    expect(pick(gloves, '12% increased Attack Speed').statId).toBe('explicit.stat_681332047');

    const ring = tradeFiltersFor(
      rare('Rings', 'Ruby Ring', [], ['Adds 4 to 8 Fire Damage']),
      index,
    );
    expect(pick(ring, 'Adds 4 to 8 Fire Damage').statId).toBe('explicit.stat_321077055');
  });

  it('maps reduced, less and negative values onto the positive stat with a negative value', () => {
    const filters = tradeFiltersFor(
      rare(
        'Boots',
        'Iron Greaves',
        ['Armour: 100'],
        [
          '10% reduced Mana Cost of Skills',
          '5% reduced Movement Speed',
          '-10% to Chaos Resistance',
        ],
      ),
      index,
    );
    // A real "reduced" stat exists for mana cost, so that value stays positive.
    expect(pick(filters, '10% reduced Mana Cost of Skills')).toMatchObject({
      statId: 'explicit.stat_474294393',
      value: 10,
    });
    expect(pick(filters, '5% reduced Movement Speed')).toMatchObject({
      statId: 'explicit.stat_2250533757',
      value: -5,
    });
    expect(pick(filters, '-10% to Chaos Resistance')).toMatchObject({
      statId: 'explicit.stat_2923486259',
      value: -10,
    });
  });

  it('matches literal numbers in the stat text and keeps only rolled values', () => {
    const filters = tradeFiltersFor(
      rare(
        'Amulets',
        'Onyx Amulet',
        [],
        [
          '+30 to maximum Energy Shield per 100 Reserved Life',
          '+30 to maximum Energy Shield per 50 Reserved Life',
          '0.6% of Physical Attack Damage Leeched as Life',
        ],
      ),
      index,
    );
    expect(pick(filters, '+30 to maximum Energy Shield per 100 Reserved Life')).toMatchObject({
      statId: 'explicit.stat_4270089231',
      values: [30],
    });
    expect(pick(filters, '+30 to maximum Energy Shield per 50 Reserved Life').statId).toBeNull();
    expect(pick(filters, '0.6% of Physical Attack Damage Leeched as Life').value).toBe(0.6);
  });

  it('maps fractured, enchant and duplicate-text stats; unknown lines stay unmapped', () => {
    const filters = tradeFiltersFor(
      rare(
        'Amulets',
        'Onyx Amulet',
        [],
        [
          'Allocates Charisma (enchant)',
          '+40 to maximum Life (fractured)',
          '+20 to Strength (fractured)',
          '8% increased Mana Reservation Efficiency of Skills',
          'Grants a made-up bonus of 7',
        ],
      ),
      index,
    );
    expect(pick(filters, 'Allocates Charisma')).toMatchObject({
      statId: 'enchant.stat_2954116742|6799',
      values: [],
      value: null,
    });
    expect(pick(filters, '+40 to maximum Life').statId).toBe('fractured.stat_3299347043');
    // Not in the fractured group of the fixture: falls back to the explicit stat.
    expect(pick(filters, '+20 to Strength').statId).toBe('explicit.stat_4080418644');
    // Two ids share this text; the first one listed wins.
    expect(pick(filters, '8% increased Mana Reservation Efficiency of Skills').statId).toBe(
      'explicit.stat_4237190083',
    );
    expect(pick(filters, 'Grants a made-up bonus of 7')).toMatchObject({
      statId: null,
      values: [],
      value: null,
    });
  });

  it('leaves every mod unmapped when the index is for another game', () => {
    const ring = fixtureItem('syn-rare-ring-advanced.txt');
    const filters = tradeFiltersFor({ ...ring, game: 'poe2' }, index);
    expect(filters.every((f) => f.statId === null)).toBe(true);
  });
});

function fakeFetch(result: unknown | Error, status = 200): FetchLike & { urls: string[] } {
  const urls: string[] = [];
  const fn = async (url: string): Promise<FetchLikeResponse> => {
    urls.push(url);
    if (result instanceof Error) throw result;
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => null },
      json: async () => result,
      text: async () => JSON.stringify(result),
    };
  };
  return Object.assign(fn, { urls });
}

describe('fetchTradeStats', () => {
  it('GETs /data/stats and builds the index', async () => {
    const fetch = fakeFetch(STATS);
    const got = await fetchTradeStats(fetch, 'poe1');
    expect(fetch.urls).toEqual(['https://www.pathofexile.com/api/trade/data/stats']);
    expect(got.size).toBe(34);
  });

  it.each([
    ['unsupported-game', () => fetchTradeStats(fakeFetch(STATS), 'poe2')],
    ['http', () => fetchTradeStats(fakeFetch({}, 503), 'poe1')],
    ['network', () => fetchTradeStats(fakeFetch(new Error('offline')), 'poe1')],
    ['rate-limited', () => fetchTradeStats(fakeFetch(new RateLimitedError(60_000)), 'poe1')],
    ['rate-limited', () => fetchTradeStats(fakeFetch({}, 429), 'poe1')],
  ])('fails with a typed %s error', async (kind, run) => {
    await expect(run()).rejects.toMatchObject({ name: 'TradeError', kind });
  });
});
