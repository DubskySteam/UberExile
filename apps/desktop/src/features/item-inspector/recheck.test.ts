import { parseItem } from '@uberexile/domain/item';
import { describe, expect, it } from 'vitest';
import type { InspectedItem } from './recent-items';
import { keepLastPrice } from './recheck';
import type { PopupContent, PopupQuote } from './state';

const ITEM = parseItem('Rarity: Currency\nDivine Orb', 'poe1');
if (!ITEM) throw new Error('must parse');
const QUOTE: PopupQuote = {
  chaos: 800,
  divine: 1,
  listings: 1,
  confidence: 'high',
  quantity: 1,
  points: [],
};
const entry: InspectedItem = {
  id: 'a',
  game: 'poe1',
  league: 'Settlers',
  title: 'Divine Orb',
  subtitle: null,
  status: 'loading',
  item: ITEM,
  quote: QUOTE,
  trade: null,
  at: 10,
  pricedAt: 20,
  pinned: true,
};
const head = { title: 'Divine Orb', subtitle: null, league: 'Standard', item: ITEM };

describe('keepLastPrice', () => {
  it('passes a new price through', () => {
    const priced: PopupContent = { ...head, status: 'priced', quote: { ...QUOTE, chaos: 900 } };
    expect(keepLastPrice(entry, priced)).toBe(priced);
  });

  it('keeps the last price, its league and time when the re-check finds none', () => {
    const failed: PopupContent = { ...head, status: 'error', message: 'poe.ninja is down' };
    expect(keepLastPrice(entry, failed)).toMatchObject({
      status: 'priced',
      quote: QUOTE,
      league: 'Settlers',
      pricedAt: 20,
      message: 'Re-check found no price: poe.ninja is down. Showing the last one.',
    });
  });

  it('without a last price the failure stands', () => {
    const failed: PopupContent = { ...head, status: 'unpriced', message: 'no match' };
    expect(keepLastPrice({ ...entry, quote: null }, failed)).toBe(failed);
  });
});
