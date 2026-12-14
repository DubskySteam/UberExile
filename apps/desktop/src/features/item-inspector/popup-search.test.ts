import { parseItem } from '@uberexile/domain/item';
import {
  buildStatIndex,
  type TradeListing,
  type TradeQuery,
  type TradeSearch,
} from '@uberexile/domain/market';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startSearchRequests } from './popup-search';
import { priceItem } from './price-check';
import type { RareDeps } from './rare-check';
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
  ],
});

// syn: typed for this test.
const RARE = parseItem(
  [
    'Item Class: Rings',
    'Rarity: Rare',
    'Gale Loop',
    'Two-Stone Ring',
    '--------',
    'Item Level: 84',
    '--------',
    '+64 to maximum Life',
    '+30% to Lightning Resistance',
  ].join('\n'),
  'poe1',
);

const LISTINGS: TradeListing[] = [5, 8].map((amount) => ({
  id: `l${amount}`,
  price: { amount, currency: 'chaos', type: '~price' },
  account: 'Seller#0000',
  character: 'SellerChar',
  online: true,
  indexed: '2026-11-26T10:00:00Z',
  whisper: null,
}));

function rareDeps() {
  const queries: TradeQuery[] = [];
  const deps: RareDeps & { queries: TradeQuery[] } = {
    queries,
    stats: vi.fn(async () => INDEX),
    chaosRates: vi.fn(async () => ({ chaos: 1, divine: 100 })),
    search: vi.fn(async (_g, _l, query: TradeQuery): Promise<TradeSearch> => {
      queries.push(query);
      return { id: 'Q', ids: LISTINGS.map((l) => l.id), total: 2 };
    }),
    listings: vi.fn(async () => LISTINGS),
  };
  return deps;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('popup "Search again"', () => {
  let stop: () => void = () => {};
  beforeEach(() => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null });
  });
  afterEach(() => stop());

  async function shownRare() {
    if (!RARE) throw new Error('synthetic rare did not parse');
    const rare = rareDeps();
    const content = await priceItem(RARE, {
      game: () => 'poe1',
      league: () => 'Standard',
      overview: async () => {
        throw new Error('poe.ninja must not be asked for a rare');
      },
      now: () => new Date(),
      rare,
    });
    const id = recordInspected(content, 'poe1', 1);
    if (!id) throw new Error('not recorded');
    inspectorStore.dispatch('show', { ...content, checkId: id });
    stop = startSearchRequests({ rare });
    return { rare, id, seq: inspectorStore.getState().seq };
  }

  it('searches once with the ticked mods and updates popup and history', async () => {
    const { rare, id, seq } = await shownRare();
    inspectorStore.dispatch('requestSearch', { seq, enabled: [true, false, false, false] });
    // A second click while it runs is ignored.
    inspectorStore.dispatch('requestSearch', { seq, enabled: [false, false, false, false] });
    await settle();
    expect(rare.search).toHaveBeenCalledTimes(2);
    // Rows: total life, total lightning res, then the two explicit lines they sum (unticked).
    expect(rare.queries[1]?.query.stats[0]?.filters).toEqual([
      { id: 'pseudo.pseudo_total_life', value: { min: 51 } },
    ]);
    expect(findInspected(id)?.trade?.rows.map((r) => r.enabled)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    const popup = inspectorStore.getState().popup;
    expect(popup?.status).toBe('priced');
    expect(popup?.trade?.rows.map((r) => r.enabled)).toEqual([true, false, false, false]);
    expect(inspectorStore.getState().searchRequest).toBeNull();
  });

  it('never searches for a stale popup', async () => {
    const { rare, seq } = await shownRare();
    inspectorStore.dispatch('requestSearch', {
      seq: seq - 1,
      enabled: [true, false, false, false],
    });
    await settle();
    expect(rare.search).toHaveBeenCalledTimes(1);
  });

  it('a click while the page searches ends with the result of the page search', async () => {
    const { rare, id, seq } = await shownRare();
    const entry = findInspected(id);
    if (!entry?.trade) throw new Error('no trade');
    const page = searchRare(id, { rows: entry.trade.rows, options: entry.trade.options }, { rare });
    inspectorStore.dispatch('requestSearch', { seq, enabled: [true, false, false, false] });
    await page;
    await settle();
    expect(rare.search).toHaveBeenCalledTimes(2);
    expect(inspectorStore.getState().popup?.status).toBe('priced');
  });

  it('without trade search the popup shows an error instead of loading', async () => {
    const { seq } = await shownRare();
    stop();
    stop = startSearchRequests({});
    inspectorStore.dispatch('requestSearch', { seq, enabled: [true, false, false, false] });
    await settle();
    expect(inspectorStore.getState().popup?.status).toBe('error');
  });

  it('a check that left the history does not stay loading', async () => {
    const { rare, seq } = await shownRare();
    useInspected.setState({ items: [], selectedId: null });
    inspectorStore.dispatch('requestSearch', { seq, enabled: [true, false, false, false] });
    await settle();
    expect(rare.search).toHaveBeenCalledTimes(1);
    expect(inspectorStore.getState().popup?.status).toBe('unpriced');
  });
});
