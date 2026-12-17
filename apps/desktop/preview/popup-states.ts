// Preview only: price popup states for /preview/popup.html. Items come from the syn-* fixtures,
// trade results and prices are made up here.
import { parseItem } from '@uberexile/domain/item';
import {
  defaultTradeRows,
  ratesFor,
  summarizeListings,
  type TradeListing,
  type TradeStatFilter,
} from '@uberexile/domain/market';
import type { InspectorState, PopupContent, PopupTrade } from '@/features/item-inspector/state';
import ring from '../../../packages/domain/fixtures/poe1/items/syn-rare-ring-advanced.txt?raw';
import goldrim from '../../../packages/domain/fixtures/poe1/items/syn-unique-goldrim.txt?raw';

const parsed = (text: string) => {
  const item = parseItem(text, 'poe1');
  if (!item) throw new Error('preview: fixture does not parse');
  return item;
};

const ringItem = parsed(ring);
const goldrimItem = parsed(goldrim);

const filters: TradeStatFilter[] = ringItem.modifiers.map((m, i) => {
  const values = (m.text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  return {
    text: m.text,
    source: m.source,
    statId: `preview.stat_${i}`,
    statText: m.text.replace(/\d+(?:\.\d+)?/g, '#'),
    values,
    value: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
  };
});

const listing = (i: number, amount: number, currency = 'chaos'): TradeListing => ({
  id: `preview-${i}`,
  price: { amount, currency, type: '~price' },
  account: 'seller',
  character: null,
  online: true,
  indexed: '2026-12-01T12:00:00Z',
  whisper: null,
});

/** Made-up rates: chaos per unit by trade currency id. */
const RATES = { chaos: 1, divine: 180, alch: 0.08, alt: 0.03 };

const trade = (prices: [number, string?][], total: number): PopupTrade => {
  const listings = prices.map(([a, c], i) => listing(i, a, c));
  return {
    rows: defaultTradeRows(filters, { ids: new Set(filters.map((f) => f.statId ?? '')) }),
    unmapped: [],
    options: {
      category: 'accessory.ring',
      matchBase: false,
      ilvl: { enabled: false, min: 84 },
      reqLevel: { enabled: false, max: 61 },
    },
    total,
    listings,
    summary: summarizeListings(listings, RATES),
    divineChaos: 180,
    rates: { ...ratesFor(listings, RATES) },
    tradeUrl: 'https://example.invalid/trade',
  };
};

const rare = (content: Partial<PopupContent>): PopupContent => ({
  status: 'priced',
  title: 'Gale Loop',
  subtitle: 'Two-Stone Ring',
  league: 'Standard',
  item: ringItem,
  checkId: 'preview-check',
  tradeSearch: true,
  ...content,
});

const days = [100, 104, 103, 109, 112, 110, 118];

export const POPUP_STATES: Record<string, PopupContent> = {
  'rare-priced': rare({
    trade: trade(
      [[28], [30], [35], [35], [40], [45], [50], [60], [1, 'divine'], [1, 'divine']],
      37,
    ),
  }),
  'rare-cheap': rare({
    trade: trade([[1, 'alch'], [2, 'alt'], [1, 'alch'], [3, 'alch'], [0.5], [1]], 14),
  }),
  'rare-loading': rare({ status: 'loading' }),
  'rare-inspected': rare({ status: 'inspected', checkId: 'preview-check' }),
  'rare-none': rare({
    status: 'unpriced',
    trade: trade([], 0),
    message: 'No listings match these mods. Untick some and search again.',
  }),
  'rare-wide': rare({
    trade: trade([[5], [5], [5], [12], [60], [140], [400], [900]], 212),
  }),
  unique: {
    status: 'priced',
    title: 'Goldrim',
    subtitle: 'Leather Cap',
    league: 'Standard',
    item: goldrimItem,
    checkId: 'preview-check-2',
    quote: {
      chaos: 118,
      divine: 0.66,
      listings: 412,
      confidence: 'high',
      quantity: 1,
      points: days.map((chaos, i) => ({ date: `2026-11-2${i}`, chaos })),
      ninjaUrl: 'https://example.invalid/ninja',
    },
  },
  error: rare({ status: 'error', message: 'Trade search failed: the site did not answer.' }),
};

export const stateFor = (name: string): InspectorState['popup'] => {
  const content = POPUP_STATES[name];
  return content ? { ...content, seq: 1 } : null;
};
