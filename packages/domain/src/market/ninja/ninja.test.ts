import { describe, expect, it } from 'vitest';
import type { FetchLike, FetchLikeResponse } from '../../net';
import { readFixture } from '../../test-utils/fixtures';
import {
  fetchNinjaOverview,
  NinjaError,
  ninjaOverviewUrl,
  parseExchangeOverview,
  parseStashOverview,
  sparklinePoints,
  toPriceQuote,
} from './ninja';

const fixture = (name: string): unknown => JSON.parse(readFixture('poe1', 'market', name));
const CURRENCY = 'real-exchange-currency-standard.json';
const CARDS = 'real-exchange-divination-standard.json';
const UNIQUES = 'rec-stash-unique-armour-standard.json';
const GEMS = 'rec-stash-skill-gem-standard.json';

function fakeFetch(body: unknown, status = 200): FetchLike & { urls: string[] } {
  const urls: string[] = [];
  const fn = async (url: string): Promise<FetchLikeResponse> => {
    urls.push(url);
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => null },
      json: async () => {
        if (body instanceof Error) throw body;
        return body;
      },
      text: async () => JSON.stringify(body),
    };
  };
  return Object.assign(fn, { urls });
}

const NOW = () => new Date('2026-11-21T12:00:00Z');
const fail = (): never => {
  throw new Error('fixture entry missing');
};

describe('poe.ninja urls', () => {
  it('routes exchange vs stash types and encodes the league', () => {
    expect(ninjaOverviewUrl('poe1', 'Standard', 'Currency')).toBe(
      'https://poe.ninja/poe1/api/economy/exchange/current/overview?league=Standard&type=Currency',
    );
    expect(ninjaOverviewUrl('poe1', 'Hardcore Covens', 'UniqueArmour')).toBe(
      'https://poe.ninja/poe1/api/economy/stash/current/item/overview?league=Hardcore%20Covens&type=UniqueArmour',
    );
  });
});

describe('exchange overview (real response)', () => {
  it('derives the divine rate from core.rates and joins names by id', () => {
    const { entries, divineChaos } = parseExchangeOverview(fixture(CURRENCY));
    expect(divineChaos).toBeCloseTo(1 / 0.001193, 6);
    const divine = entries.find((e) => e.id === 'divine');
    expect(divine).toMatchObject({ name: 'Divine Orb', chaos: 838.3, detailsId: 'divine-orb' });
    expect(divine?.divine).toBeCloseTo(1, 2);
    expect(entries.find((e) => e.id === 'exalted')).toMatchObject({
      name: 'Exalted Orb',
      chaos: 9.61,
    });
  });

  it('divination cards share the exchange shape; null sparkline days are kept', () => {
    const { entries } = parseExchangeOverview(fixture(CARDS));
    const card = entries.find((e) => e.id === 'baited-expectations');
    expect(card).toMatchObject({ name: 'Baited Expectations', chaos: 30.5 });
    expect(card?.sparkline).toEqual([null, null, 0, 0, null, null, -1.61]);
  });
});

describe('stash overview (recorded, trimmed)', () => {
  it('keeps link and gem variants apart', () => {
    const { entries, divineChaos } = parseStashOverview(fixture(UNIQUES));
    expect(divineChaos).toBeCloseTo(8720622 / 10403, 6);
    const shav = entries.filter((e) => e.name === "Shavronne's Wrappings");
    expect(shav.map((e) => [e.links, e.chaos])).toEqual([
      [6, 290],
      [5, 52.4],
      [null, 50],
    ]);
    expect(shav[0]).toMatchObject({
      baseType: "Occultist's Vestment",
      listings: 642,
      detailsId: 'shavronnes-wrappings-occultists-vestment-6l',
    });
    const gems = parseStashOverview(fixture(GEMS)).entries;
    expect(gems.find((e) => e.id === 'flicker-strike-20-20')).toMatchObject({
      gemLevel: 20,
      gemQuality: 20,
      variant: '20/20',
      chaos: 9557,
    });
  });
});

describe('fetchNinjaOverview', () => {
  it('fetches, parses and stamps the snapshot', async () => {
    const fetch = fakeFetch(fixture(CURRENCY));
    const o = await fetchNinjaOverview(fetch, 'poe1', 'Standard', 'Currency', NOW);
    expect(fetch.urls).toHaveLength(1);
    expect(o).toMatchObject({ game: 'poe1', league: 'Standard', type: 'Currency' });
    expect(o.fetchedAt).toBe('2026-11-21T12:00:00.000Z');
    const quote = toPriceQuote(
      o.entries.find((e) => e.id === 'exalted') ?? o.entries[0] ?? fail(),
      o,
    );
    expect(quote).toMatchObject({ chaos: 9.61, source: 'poe.ninja', league: 'Standard' });
    expect(quote.divine).toBeCloseTo(9.61 * 0.001193, 6);
  });

  it.each([
    ['schema', fakeFetch({ lines: 'nope' })],
    ['schema', fakeFetch(new Error('bad json'))],
    ['http', fakeFetch('not found', 404)],
  ] as const)('fails with a typed %s error', async (kind, fetch) => {
    const err = await fetchNinjaOverview(fetch, 'poe1', 'Standard', 'UniqueArmour').catch((e) => e);
    expect(err).toBeInstanceOf(NinjaError);
    expect(err.kind).toBe(kind);
  });

  it('network failures and PoE2 are typed errors too', async () => {
    const down: FetchLike = async () => {
      throw new Error('offline');
    };
    await expect(fetchNinjaOverview(down, 'poe1', 'Standard', 'Currency')).rejects.toMatchObject({
      kind: 'network',
    });
    await expect(
      fetchNinjaOverview(fakeFetch({}), 'poe2', 'Standard', 'Currency'),
    ).rejects.toMatchObject({ kind: 'unsupported-game' });
  });
});

describe('sparklinePoints', () => {
  it('turns % change into daily chaos prices ending at today', () => {
    const { entries } = parseStashOverview(fixture(UNIQUES));
    const shav6 = entries.find((e) => e.id === 'shavronnes-wrappings-occultists-vestment-6l');
    if (!shav6) throw new Error('fixture');
    const points = sparklinePoints(shav6, NOW());
    expect(points).toHaveLength(7);
    expect(points[0]?.date).toBe('2026-11-15');
    expect(points[6]).toEqual({ date: '2026-11-21', chaos: 290 });
    expect(points[0]?.chaos).toBeCloseTo(290 / 1.45, 6);
  });

  it('skips missing days and handles empty sparklines', () => {
    const card = parseExchangeOverview(fixture(CARDS)).entries.find(
      (e) => e.id === 'baited-expectations',
    );
    if (!card) throw new Error('fixture');
    expect(sparklinePoints(card, NOW()).map((p) => p.date)).toEqual([
      '2026-11-17',
      '2026-11-18',
      '2026-11-21',
    ]);
    expect(sparklinePoints({ ...card, sparkline: [] }, NOW())).toEqual([]);
  });
});
