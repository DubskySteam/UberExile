import { type ParsedItem, parseItem } from '@uberexile/domain/item';
import {
  buildStatIndex,
  type TradeListing,
  type TradeQuery,
  type TradeSearch,
} from '@uberexile/domain/market';
import { describe, expect, it, vi } from 'vitest';
import { priceItem } from './price-check';
import { isTradeSearch, type RareDeps } from './rare-check';

// syn: PoE2 items typed for this test, stats as in the trimmed real PoE2 response.
const INDEX = buildStatIndex('poe2', {
  result: [
    {
      id: 'pseudo',
      entries: [{ id: 'pseudo.pseudo_total_life', text: '+# total maximum Life' }],
    },
    { id: 'explicit', entries: [{ id: 'explicit.stat_3299347043', text: '# to maximum Life' }] },
  ],
});

const parse = (lines: string[]): ParsedItem => {
  const item = parseItem(lines.join('\n'), 'poe2');
  if (!item) throw new Error('synthetic item did not parse');
  return item;
};
const UNIQUE = parse([
  'Item Class: Helmets',
  'Rarity: Unique',
  'Mask of the Sanguimancer',
  'Face Mask',
  '--------',
  'Item Level: 82',
  '--------',
  '+87 to maximum Life',
]);
const RARE = parse([
  'Item Class: Rings',
  'Rarity: Rare',
  'Gale Loop',
  'Sapphire Ring',
  '--------',
  'Item Level: 84',
  '--------',
  '+64 to maximum Life',
]);

const listing = (amount: number, currency: string): TradeListing => ({
  id: `${amount}${currency}`,
  price: { amount, currency, type: '~price' },
  account: 'Seller#0000',
  character: 'SellerChar',
  online: true,
  indexed: '2026-12-11T10:00:00Z',
  whisper: null,
});

function deps(listings = [listing(3, 'exalted'), listing(1, 'chaos'), listing(1, 'divine')]) {
  const queries: TradeQuery[] = [];
  const rare: RareDeps & { queries: TradeQuery[] } = {
    queries,
    stats: vi.fn(async () => INDEX),
    chaosRates: vi.fn(async () => ({ chaos: 1 })),
    search: vi.fn(async (_g, _l, query: TradeQuery): Promise<TradeSearch> => {
      queries.push(query);
      return { id: 'Q', ids: listings.map((l) => l.id), total: listings.length };
    }),
    listings: vi.fn(async () => listings),
  };
  return {
    rare,
    price: {
      game: () => 'poe2' as const,
      league: () => 'Standard',
      overview: async () => {
        throw new Error('poe.ninja has no PoE2 prices to ask for');
      },
      now: () => new Date(),
      rare,
    },
  };
}

describe('PoE2 price check', () => {
  it('searches rares and uniques on trade', () => {
    expect(isTradeSearch(RARE)).toBe(true);
    expect(isTradeSearch(UNIQUE)).toBe(true);
    expect(isTradeSearch({ ...UNIQUE, flags: { ...UNIQUE.flags, unidentified: true } })).toBe(
      false,
    );
  });

  it('finds a unique by name and base, mod rows unticked', async () => {
    const { rare, price } = deps();
    const r = await priceItem(UNIQUE, price);
    expect(r.status).toBe('priced');
    expect(rare.queries[0]?.query).toMatchObject({
      name: 'Mask of the Sanguimancer',
      type: 'Face Mask',
      stats: [{ type: 'and', filters: [] }],
    });
    expect(r.trade?.rows.length).toBeGreaterThan(0);
    expect(r.trade?.rows.every((row) => !row.enabled)).toBe(true);
  });

  it('asks for no chaos rates and keeps prices as listed', async () => {
    const { rare, price } = deps();
    const r = await priceItem(RARE, price);
    expect(rare.chaosRates).not.toHaveBeenCalled();
    expect(r.trade?.summary).toEqual({ priced: 0, minChaos: null, medianChaos: null });
    expect(r.trade?.listings[0]?.price).toEqual({ amount: 3, currency: 'exalted', type: '~price' });
    expect(rare.queries[0]?.query.stats[0]?.filters).toEqual([
      { id: 'pseudo.pseudo_total_life', value: { min: 51 } },
    ]);
  });
});
