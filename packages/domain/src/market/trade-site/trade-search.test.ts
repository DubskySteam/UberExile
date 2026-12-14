import { describe, expect, it } from 'vitest';
import { type ParsedItem, parseItem } from '../../item';
import type { FetchLike, FetchLikeResponse } from '../../net';
import { createLimitedFetch } from '../../net';
import { readFixture } from '../../test-utils/fixtures';
import { fakeClock, response } from '../../test-utils/http';
import { parseExchangeOverview } from '../ninja/ninja';
import { tradeQueryUrl } from './trade-links';
import {
  buildTradeQuery,
  chaosRates,
  defaultTradeRows,
  fetchTradeListings,
  listingChaos,
  ratesFor,
  searchTrade,
  summarizeListings,
  type TradeListing,
  type TradeSearch,
} from './trade-search';
import type { TradeStatFilter } from './trade-stats';

const json = (name: string): unknown => JSON.parse(readFixture('poe1', 'trade', name));
const SEARCH = json('rec-search-rare-ring.json');
const FETCH = json('rec-fetch-rare-ring.json');

const ring = (): ParsedItem => {
  const item = parseItem(readFixture('poe1', 'items', 'syn-rare-ring-advanced.txt'), 'poe1');
  if (!item) throw new Error('fixture is not an item');
  return item;
};

interface Call {
  url: string;
  init?: Parameters<FetchLike>[1];
}

function fakeFetch(body: unknown, status = 200): FetchLike & { calls: Call[] } {
  const calls: Call[] = [];
  const fn = async (url: string, init?: Parameters<FetchLike>[1]): Promise<FetchLikeResponse> => {
    calls.push({ url, init });
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => null },
      json: async () => body,
      text: async () => JSON.stringify(body),
    };
  };
  return Object.assign(fn, { calls });
}

describe('buildTradeQuery', () => {
  it('searches listings you can buy now of the base type and rarity with the enabled stats', () => {
    const query = buildTradeQuery(ring(), [
      { statId: 'explicit.stat_3299347043', enabled: true, min: 58 },
      { statId: 'explicit.stat_2901986750', enabled: false, min: 10 },
      { statId: 'crafted.stat_1671376347', enabled: true, min: null, max: 30 },
      { statId: 'enchant.stat_2954116742|6799', enabled: true, min: null },
    ]);
    expect(query).toEqual({
      query: {
        status: { option: 'available' },
        type: 'Two-Stone Ring',
        stats: [
          {
            type: 'and',
            filters: [
              { id: 'explicit.stat_3299347043', value: { min: 58 } },
              { id: 'crafted.stat_1671376347', value: { max: 30 } },
              { id: 'enchant.stat_2954116742|6799' },
            ],
          },
        ],
        filters: { type_filters: { filters: { rarity: { option: 'rare' } } } },
      },
      sort: { price: 'asc' },
    });
  });

  it('can search any status and any base', () => {
    const { query } = buildTradeQuery(ring(), [], { online: false, matchBase: false });
    expect(query.status).toEqual({ option: 'any' });
    expect(query.type).toBeUndefined();
  });

  it('searches uniques by name, base and rarity; no rarity filter without a rarity', () => {
    const unique = buildTradeQuery({ ...ring(), rarity: 'Unique', name: 'Bereks Grip' }, []);
    expect(unique.query).toMatchObject({ name: 'Bereks Grip', type: ring().baseType });
    expect(unique.query.filters).toEqual({
      type_filters: { filters: { rarity: { option: 'unique' } } },
    });
    expect(buildTradeQuery({ ...ring(), rarity: null }, []).query.filters).toBeUndefined();
    expect(buildTradeQuery({ ...ring(), rarity: 'Magic' }, []).query.filters).toEqual({
      type_filters: { filters: { rarity: { option: 'magic' } } },
    });
  });

  it('never fetches more than 10 or fewer than 0 ids', async () => {
    const fetch = fakeFetch(FETCH);
    const ids = Array.from({ length: 12 }, (_, i) => `id${i}`);
    await fetchTradeListings(fetch, 'poe1', { id: 'Q', ids, total: 12 }, -3);
    expect(fetch.calls).toHaveLength(0);
  });

  it('builds a trade page link from the same body', () => {
    const url = tradeQueryUrl('poe1', 'Standard', buildTradeQuery(ring(), []));
    expect(url?.startsWith('https://www.pathofexile.com/trade/search/Standard?q=')).toBe(true);
    expect(tradeQueryUrl('poe1', 'SSF Standard', {})).toBeNull();
  });
});

describe('searchTrade', () => {
  it('POSTs the body as JSON to the league and returns id, ids and total', async () => {
    const fetch = fakeFetch(SEARCH);
    const body = buildTradeQuery(ring(), []);
    const search = await searchTrade(fetch, 'poe1', 'Hardcore Covens', body);
    expect(fetch.calls[0]?.url).toBe(
      'https://www.pathofexile.com/api/trade/search/Hardcore%20Covens',
    );
    expect(fetch.calls[0]?.init?.method).toBe('POST');
    expect(fetch.calls[0]?.init?.headers?.['Content-Type']).toBe('application/json');
    expect(JSON.parse(fetch.calls[0]?.init?.body ?? '')).toEqual(body);
    expect(search.total).toBe(781);
    expect(search.ids).toHaveLength(12);
    expect(search.id.length).toBeGreaterThan(10);
  });

  it.each([
    [
      'schema',
      () => searchTrade(fakeFetch({ id: 1 }), 'poe1', 'Standard', buildTradeQuery(ring(), [])),
    ],
    [
      'http',
      () => searchTrade(fakeFetch({}, 400), 'poe1', 'Standard', buildTradeQuery(ring(), [])),
    ],
  ])('fails with a typed %s error', async (kind, run) => {
    await expect(run()).rejects.toMatchObject({ name: 'TradeError', kind });
  });
});

describe('fetchTradeListings', () => {
  const search: TradeSearch = {
    id: 'Q1',
    ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'],
    total: 11,
  };

  it('GETs at most 10 ids with the search id and normalises the listings', async () => {
    const fetch = fakeFetch(FETCH);
    const listings = await fetchTradeListings(fetch, 'poe1', search);
    expect(fetch.calls[0]?.url).toBe(
      'https://www.pathofexile.com/api/trade/fetch/a,b,c,d,e,f,g,h,i,j?query=Q1',
    );
    expect(listings).toHaveLength(3);
    expect(listings[0]).toMatchObject({
      price: { amount: 2, currency: 'chaos', type: '~price' },
      account: 'Seller1#0000',
      character: 'SellerChar1',
      online: true,
      indexed: '2026-09-09T18:02:23Z',
    });
    expect(listings[0]?.whisper?.startsWith('@SellerChar1 Hi, I would like to buy')).toBe(true);
  });

  it('makes no request without ids and drops listings that fail their schema', async () => {
    const none = fakeFetch(FETCH);
    expect(await fetchTradeListings(none, 'poe1', { id: 'Q', ids: [], total: 0 })).toEqual([]);
    expect(none.calls).toHaveLength(0);

    const broken = {
      result: [{ id: 'x' }, ...(FETCH as { result: unknown[] }).result.slice(0, 1)],
    };
    expect(await fetchTradeListings(fakeFetch(broken), 'poe1', search)).toHaveLength(1);
  });

  it('keeps a listing without a price, with price null', async () => {
    const first = (FETCH as { result: { listing: object }[] }).result[0];
    const noPrice = { result: [{ ...first, listing: { ...first?.listing, price: null } }] };
    const [listing] = await fetchTradeListings(fakeFetch(noPrice), 'poe1', search);
    expect(listing?.price).toBeNull();
  });

  it('fails with a typed error on a bad response', async () => {
    await expect(
      fetchTradeListings(fakeFetch({ result: 'x' }), 'poe1', search),
    ).rejects.toMatchObject({
      kind: 'schema',
    });
  });
});

describe('prices', () => {
  const listing = (amount: number, currency: string): TradeListing => ({
    id: `${amount}${currency}`,
    price: { amount, currency, type: '~price' },
    account: 'A',
    character: null,
    online: true,
    indexed: '',
    whisper: null,
  });

  it('converts chaos and divine; other currencies and missing prices are skipped', () => {
    expect(listingChaos({ amount: 3, currency: 'chaos', type: '~b/o' }, null)).toBe(3);
    const rates = { divine: 200, alch: 0.08 };
    expect(listingChaos({ amount: 2, currency: 'divine', type: '~b/o' }, rates)).toBe(400);
    expect(listingChaos({ amount: 2, currency: 'divine', type: '~b/o' }, null)).toBeNull();
    // Below one chaos: one Orb of Alchemy.
    expect(listingChaos({ amount: 1, currency: 'alch', type: '~price' }, rates)).toBe(0.08);
    expect(listingChaos({ amount: 2, currency: 'exalted', type: '~b/o' }, rates)).toBeNull();
    expect(listingChaos(null, rates)).toBeNull();
  });

  it('summarises min and median in chaos', () => {
    const odd = [
      listing(5, 'chaos'),
      listing(1, 'divine'),
      listing(2, 'chaos'),
      listing(9, 'exalted'),
    ];
    expect(summarizeListings(odd, { divine: 100 })).toEqual({
      priced: 3,
      minChaos: 2,
      medianChaos: 5,
    });
    const even = [listing(2, 'chaos'), listing(4, 'chaos')];
    expect(summarizeListings(even, null)).toEqual({ priced: 2, minChaos: 2, medianChaos: 3 });
    expect(summarizeListings([], { divine: 100 })).toEqual({
      priced: 0,
      minChaos: null,
      medianChaos: null,
    });
  });
});

describe('rate limits', () => {
  it('keeps search and fetch on separate policy lanes', async () => {
    const { clock, sleeps } = fakeClock();
    const policy = (url: string) =>
      url.includes('/search/')
        ? { name: 'trade-search-request-limit', rule: '1:10:60', state: '1:10:0' }
        : { name: 'trade-fetch-request-limit', rule: '12:4:10', state: '1:4:0' };
    const fetch: FetchLike = async (url) => {
      const p = policy(url);
      const res = response(200, {
        'X-Rate-Limit-Policy': p.name,
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': p.rule,
        'X-Rate-Limit-Ip-State': p.state,
      });
      return { ...res, json: async () => (url.includes('/search/') ? SEARCH : FETCH) };
    };
    const limited = createLimitedFetch({ fetch, clock });
    const body = buildTradeQuery(ring(), []);
    // Through the real client functions, so a URL change that moves them onto one lane fails here.
    const search = await searchTrade(limited, 'poe1', 'Standard', body);
    // The search budget (1 per 10 s) is used up; the fetch must not wait for it.
    await fetchTradeListings(limited, 'poe1', search);
    expect(sleeps).toEqual([]);
    await searchTrade(limited, 'poe1', 'Standard', body);
    expect(sleeps).toEqual([10_000]);
  });
});

describe('defaultTradeRows', () => {
  const f = (over: Partial<TradeStatFilter>): TradeStatFilter => ({
    text: 't',
    source: 'explicit',
    statId: 'explicit.stat_1',
    statText: 't',
    values: [10],
    value: 10,
    ...over,
  });

  it('keeps mapped filters, ticks explicit/crafted/fractured and sets min to 80 % rounded down', () => {
    const rows = defaultTradeRows(
      [
        f({ value: 64 }),
        f({ source: 'crafted', value: 6.5 }),
        f({ source: 'fractured', value: 0.6 }),
        f({ source: 'implicit', value: 14 }),
        f({ source: 'enchant', values: [], value: null }),
        f({ value: -5 }),
        f({ statId: null, value: null }),
        f({ statId: 'explicit.stat_2' }), // not in the stat list: never searched
      ],
      { ids: new Set(['explicit.stat_1']) },
    );
    expect(rows.map((r) => [r.source, r.enabled, r.min])).toEqual([
      ['explicit', true, 51],
      ['crafted', true, 5.2],
      ['fractured', true, 0.4],
      ['implicit', false, 11],
      ['enchant', false, null],
      ['explicit', false, null],
    ]);
  });
});

describe('chaosRates', () => {
  it('keys the poe.ninja currency lines by trade currency id', () => {
    const raw = JSON.parse(readFixture('poe1', 'market', 'real-exchange-currency-standard.json'));
    const { entries, divineChaos } = parseExchangeOverview(raw);
    const rates = chaosRates(entries, divineChaos);
    expect(rates.chaos).toBe(1);
    expect(rates.divine).toBeCloseTo(838.2, 0);
    // Trade ids (verified list): an Orb of Alchemy is worth less than one chaos.
    expect(rates.alch).toBeGreaterThan(0);
    expect(rates.alch).toBeLessThan(1);
    for (const id of ['alt', 'fusing', 'chrome', 'jewellers', 'regal', 'exalted', 'annul'])
      expect(rates[id], id).toBeGreaterThan(0);
  });

  it('ratesFor keeps only the currencies the listings use', () => {
    const listing = (currency: string) =>
      ({ price: { amount: 1, currency, type: '~price' } }) as TradeListing;
    const rates = { chaos: 1, divine: 200, alch: 0.08, exalted: 10 };
    expect(ratesFor([listing('alch'), listing('chaos'), listing('mystery')], rates)).toEqual({
      alch: 0.08,
      chaos: 1,
    });
  });
});
