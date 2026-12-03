import { describe, expect, it } from 'vitest';
import { listingAxis } from './listing-axis';

const c = (amount: number) => ({ amount, currency: 'chaos' });
const d = (amount: number) => ({ amount, currency: 'divine' });

describe('listingAxis', () => {
  it('spans the chaos listings with round ticks and marks the cheapest', () => {
    const axis = listingAxis([c(35), c(28), c(30), c(35), c(40), c(45), c(50), c(60)], 43);
    expect(axis.ticks.map((t) => t.value)).toEqual([20, 30, 40, 50, 60]);
    expect(axis.ticks[0]?.at).toBe(0);
    expect(axis.ticks.at(-1)?.at).toBe(1);
    expect(axis.dots[0]).toMatchObject({ chaos: 28, cheapest: true, stack: 0 });
    expect(axis.dots.filter((dot) => dot.cheapest)).toHaveLength(1);
    expect(axis.median?.at).toBeCloseTo(23 / 40);
  });

  it('stacks equal prices instead of hiding one under the other', () => {
    const axis = listingAxis([c(35), c(35), c(35), c(40)], null);
    expect(axis.dots.map((dot) => dot.stack)).toEqual([0, 1, 2, 0]);
    expect(new Set(axis.dots.slice(0, 3).map((dot) => dot.at)).size).toBe(1);
  });

  it('puts divine listings on their own stub and counts other currencies', () => {
    const axis = listingAxis(
      [c(28), c(30), d(1), d(1), d(2), { amount: 3, currency: 'exalted' }],
      180,
    );
    expect(axis.divine).toEqual([
      { amount: 1, stack: 0 },
      { amount: 1, stack: 1 },
      { amount: 2, stack: 0 },
    ]);
    expect(axis.other).toBe(1);
    // A median among the divine listings is not drawn on the chaos axis.
    expect(axis.median).toBeNull();
  });

  it('keeps a single price readable', () => {
    const axis = listingAxis([c(7)], 7);
    expect(axis.ticks.map((t) => t.value)).toEqual([7, 8]);
    expect(axis.dots).toEqual([{ at: 0, stack: 0, chaos: 7, cheapest: true }]);
  });

  it('copes with big spans and with no chaos listings at all', () => {
    expect(listingAxis([c(150), c(900)], null).ticks.map((t) => t.value)).toEqual([
      0, 250, 500, 750, 1000,
    ]);
    expect(listingAxis([d(1)], 200)).toMatchObject({ ticks: [], dots: [], median: null });
  });
});
