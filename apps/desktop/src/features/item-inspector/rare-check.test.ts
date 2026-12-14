import { type ParsedItem, parseItem } from '@uberexile/domain/item';
import {
  buildStatIndex,
  TradeError,
  type TradeListing,
  type TradeQuery,
  type TradeSearch,
} from '@uberexile/domain/market';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { priceItem } from './price-check';
import { isTradeSearch, type RareDeps } from './rare-check';
import { findInspected, recordInspected, useInspected } from './recent-items';
import { INITIAL_INSPECTOR_STATE } from './state';
import { inspectorStore, searchRare } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));

// Synthetic stats subset (ids as in the recorded trade stats fixture).
const INDEX = buildStatIndex('poe1', {
  result: [
    {
      id: 'pseudo',
      entries: [
        { id: 'pseudo.pseudo_total_life', text: '+# total maximum Life' },
        {
          id: 'pseudo.pseudo_total_lightning_resistance',
          text: '+#% total to Lightning Resistance',
        },
      ],
    },
    {
      id: 'explicit',
      entries: [
        { id: 'explicit.stat_3299347043', text: '+# to maximum Life' },
        { id: 'explicit.stat_1671376347', text: '+#% to Lightning Resistance' },
      ],
    },
    {
      id: 'implicit',
      entries: [{ id: 'implicit.stat_1', text: '+#% to Fire and Cold Resistances' }],
    },
  ],
});

// syn: typed for this test.
const PARSED = parseItem(
  [
    'Item Class: Rings',
    'Rarity: Rare',
    'Gale Loop',
    'Two-Stone Ring',
    '--------',
    'Item Level: 84',
    '--------',
    '+14% to Fire and Cold Resistances (implicit)',
    '--------',
    '+64 to maximum Life',
    '+30% to Lightning Resistance',
    'Grants a made-up bonus of 7',
  ].join('\n'),
  'poe1',
);
if (!PARSED) throw new Error('synthetic rare did not parse');
const RARE: ParsedItem = PARSED;

const listing = (amount: number, currency: string): TradeListing => ({
  id: `${amount}${currency}`,
  price: { amount, currency, type: '~price' },
  account: 'Seller#0000',
  character: 'SellerChar',
  online: true,
  indexed: '2026-11-26T10:00:00Z',
  whisper: null,
});

function rareDeps(
  total = 3,
  listings = [listing(5, 'chaos'), listing(1, 'divine'), listing(8, 'chaos')],
) {
  const queries: TradeQuery[] = [];
  const deps: RareDeps & { queries: TradeQuery[] } = {
    queries,
    stats: vi.fn(async () => INDEX),
    chaosRates: vi.fn(async () => ({ chaos: 1, divine: 100 })),
    search: vi.fn(async (_g, _l, query: TradeQuery): Promise<TradeSearch> => {
      queries.push(query);
      return { id: 'Q', ids: listings.map((l) => l.id), total };
    }),
    listings: vi.fn(async () => listings),
  };
  return deps;
}

const priceDeps = (rare?: RareDeps) => ({
  game: () => 'poe1' as const,
  league: () => 'Standard',
  overview: async () => {
    throw new Error('poe.ninja must not be asked for a rare');
  },
  now: () => new Date(),
  rare,
});

describe('rare price check', () => {
  it('searches trade once with the default rows and summarises the first listings', async () => {
    const rare = rareDeps();
    const r = await priceItem(RARE, priceDeps(rare));
    expect(r.status).toBe('priced');
    expect(rare.search).toHaveBeenCalledTimes(1);
    expect(rare.listings).toHaveBeenCalledTimes(1);
    expect(rare.queries[0]?.query.stats[0]?.filters).toEqual([
      { id: 'pseudo.pseudo_total_life', value: { min: 51 } },
      { id: 'pseudo.pseudo_total_lightning_resistance', value: { min: 24 } },
    ]);
    expect(r.trade).toMatchObject({
      total: 3,
      divineChaos: 100,
      summary: { priced: 3, minChaos: 5, medianChaos: 8 },
      unmapped: ['Grants a made-up bonus of 7'],
    });
    // Totals first; the implicit and the explicit lines the totals sum are rows, but unticked.
    expect(r.trade?.rows.map((x) => x.enabled)).toEqual([true, true, false, false, false]);
    expect(
      r.trade?.tradeUrl?.startsWith('https://www.pathofexile.com/trade/search/Standard?q='),
    ).toBe(true);
  });

  it('searches the item class, not the base, by default', async () => {
    const rare = rareDeps();
    const r = await priceItem(RARE, priceDeps(rare));
    const q = rare.queries[0]?.query;
    expect(q?.type).toBeUndefined();
    expect(q?.filters?.type_filters?.filters.category).toEqual({ option: 'accessory.ring' });
    expect(q?.filters?.misc_filters).toBeUndefined();
    expect(r.trade?.options).toMatchObject({ category: 'accessory.ring', matchBase: false });
  });

  it('checks magic equipment on trade with one search + one fetch', async () => {
    const rare = rareDeps();
    const magic: ParsedItem = {
      ...RARE,
      rarity: 'Magic',
      name: null,
      baseType: 'Two-Stone Ring of the Whale',
    };
    const r = await priceItem(magic, priceDeps(rare));
    expect(r.status).toBe('priced');
    expect(rare.search).toHaveBeenCalledTimes(1);
    expect(rare.listings).toHaveBeenCalledTimes(1);
    expect(rare.queries[0]?.query.type).toBeUndefined();
    expect(rare.queries[0]?.query.filters?.type_filters?.filters.rarity).toEqual({
      option: 'magic',
    });
    // Magic items without a trade category (maps, ...) stay on poe.ninja.
    expect(isTradeSearch({ ...magic, itemClass: 'Maps' })).toBe(false);
  });

  it('no matches → unpriced with a hint, rows kept for refining', async () => {
    const r = await priceItem(RARE, priceDeps(rareDeps(0, [])));
    expect(r).toMatchObject({ status: 'unpriced', trade: { total: 0 } });
    expect(r.message).toMatch(/Untick or lower/);
    expect(r.trade?.rows).toHaveLength(5);
  });

  it('a rate limit or stats failure is an error; the rows survive when they were built', async () => {
    const limited = rareDeps();
    limited.search = vi.fn(async () => {
      throw new TradeError('rate-limited', 'x');
    });
    const r = await priceItem(RARE, priceDeps(limited));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/slow down/) });
    expect(r.trade?.rows).toHaveLength(5);

    const noStats = rareDeps();
    noStats.stats = vi.fn(async () => {
      throw new TradeError('network', 'x');
    });
    const e = await priceItem(RARE, priceDeps(noStats));
    expect(e).toMatchObject({ status: 'error', message: 'Could not reach the trade site.' });
    expect(e.trade).toBeUndefined();
  });

  it("a refused search shows the site's reason", async () => {
    const refused = rareDeps();
    refused.search = vi.fn(async () => {
      throw new TradeError('http', 'x', 400, 'Unknown stat provided: pseudo.pseudo_total_x');
    });
    const r = await priceItem(RARE, priceDeps(refused));
    expect(r.message).toBe(
      'The trade site refused the search: Unknown stat provided: pseudo.pseudo_total_x (HTTP 400)',
    );
  });

  it('prices listings in other currencies, also below one chaos', async () => {
    const rare = rareDeps(2, [listing(1, 'alch'), listing(3, 'chaos')]);
    rare.chaosRates = vi.fn(async () => ({ chaos: 1, divine: 100, alch: 0.08, exalted: 9 }));
    const r = await priceItem(RARE, priceDeps(rare));
    expect(r.trade?.summary.minChaos).toBeCloseTo(0.08);
    // Only the rates the listings use travel with the check.
    expect(r.trade?.rates).toEqual({ alch: 0.08, chaos: 1 });
    expect(r.trade?.divineChaos).toBe(100);
  });

  it('missing currency rates still price chaos listings', async () => {
    const rare = rareDeps();
    rare.chaosRates = vi.fn(async () => {
      throw new Error('ninja down');
    });
    const r = await priceItem(RARE, priceDeps(rare));
    expect(r.trade?.summary).toEqual({ priced: 2, minChaos: 5, medianChaos: 6.5 });
  });

  it('stays not priceable without rare deps or when unidentified', async () => {
    expect((await priceItem(RARE, priceDeps())).status).toBe('unpriced');
    const unid = { ...RARE, flags: { ...RARE.flags, unidentified: true } };
    const r = await priceItem(unid, priceDeps(rareDeps()));
    expect(r.status).toBe('unpriced');
  });
});

describe('searchRare (page refine)', () => {
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null });
  });

  const trade = (id: string) => {
    const t = findInspected(id)?.trade;
    if (!t) throw new Error('no trade state');
    return t;
  };

  async function pricedEntry(rare: RareDeps) {
    const content = await priceItem(RARE, priceDeps(rare));
    const id = recordInspected(content, 'poe1', 1);
    if (!id) throw new Error('not recorded');
    return id;
  }

  it('searches with the edited rows, once per call, without asking for stats again', async () => {
    const rare = rareDeps();
    const id = await pricedEntry(rare);
    const rows = (findInspected(id)?.trade?.rows ?? []).map((r) => ({ ...r, enabled: false }));
    await searchRare(id, { rows, options: trade(id).options }, { rare });
    expect(rare.stats).toHaveBeenCalledTimes(1);
    expect(rare.search).toHaveBeenCalledTimes(2);
    expect(rare.queries[1]?.query.stats[0]?.filters).toEqual([]);
    expect(findInspected(id)).toMatchObject({ status: 'priced', trade: { rows } });
    expect(findInspected(id)?.trade?.unmapped).toEqual(['Grants a made-up bonus of 7']);
  });

  it('applies the edited scope options', async () => {
    const rare = rareDeps();
    const id = await pricedEntry(rare);
    const options = {
      ...trade(id).options,
      matchBase: true,
      ilvl: { enabled: true, min: 82 },
      reqLevel: { enabled: true, max: 50 },
    };
    await searchRare(id, { rows: trade(id).rows, options }, { rare });
    const q = rare.queries[1]?.query;
    expect(q?.type).toBe('Two-Stone Ring');
    expect(q?.filters?.misc_filters).toEqual({ filters: { ilvl: { min: 82 } } });
    expect(q?.filters?.req_filters).toEqual({ filters: { lvl: { max: 50 } } });
    expect(trade(id).options).toEqual(options);
  });

  it('ignores clicks while a search is running', async () => {
    const rare = rareDeps();
    const id = await pricedEntry(rare);
    const rows = findInspected(id)?.trade?.rows ?? [];
    const first = searchRare(id, { rows, options: trade(id).options }, { rare });
    expect(findInspected(id)?.status).toBe('loading');
    expect(findInspected(id)?.trade?.rows).toEqual(rows);
    await searchRare(id, { rows, options: trade(id).options }, { rare });
    await first;
    expect(rare.search).toHaveBeenCalledTimes(2);
  });
});
