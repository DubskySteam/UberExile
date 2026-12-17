import { describe, expect, it } from 'vitest';
import type { InspectedItem } from '../recent-items';
import { railPrice } from './rail-price';

type Entry = Parameters<typeof railPrice>[0];
const trade = (minChaos: number | null, price: { amount: number; currency: string } | null) =>
  ({ summary: { minChaos }, listings: [{ price }] }) as unknown as InspectedItem['trade'];
const base: Entry = { status: 'inspected', quote: null, trade: null };

describe('railPrice', () => {
  it('shows a poe.ninja price', () => {
    const quote = { chaos: 12 } as InspectedItem['quote'];
    expect(railPrice({ ...base, status: 'priced', quote })).toEqual({ text: '12 c', priced: true });
  });

  it('shows a rare in chaos, else in the cheapest listing’s own currency', () => {
    const inChaos = railPrice({ ...base, status: 'priced', trade: trade(28, null) });
    expect(inChaos).toEqual({ text: 'from 28 c', priced: true });
    const noRate = railPrice({
      ...base,
      status: 'priced',
      trade: trade(null, { amount: 5, currency: 'exalted' }),
    });
    expect(noRate).toEqual({ text: 'from 5 exalted', priced: true });
  });

  it('keeps a restored pin’s saved price and tells unchecked from nothing found', () => {
    expect(railPrice({ ...base, savedMinChaos: 65 }).text).toBe('from 65 c');
    expect(railPrice(base).text).toBe('not priced');
    expect(railPrice({ ...base, status: 'unpriced' }).text).toBe('no price');
    expect(railPrice({ ...base, status: 'loading' }).text).toBe('…');
  });
});
