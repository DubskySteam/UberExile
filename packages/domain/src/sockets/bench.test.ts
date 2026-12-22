import { describe, expect, it } from 'vitest';
import { type ChromaticInput, compareMethods, costWithin, POE1_BENCH_RECIPES } from './index';

const input = (
  req: [number, number, number],
  socketCount: number,
  want: [number, number, number],
): ChromaticInput => ({
  requirements: { str: req[0], dex: req[1], int: req[2] },
  socketCount,
  desired: { red: want[0], green: want[1], blue: want[2] },
});

const best = (rows: ReturnType<typeof compareMethods>) => rows.find((r) => r.best)?.id;
const ids = (rows: ReturnType<typeof compareMethods>) => rows.map((r) => r.id).sort();

describe('POE1_BENCH_RECIPES', () => {
  it('has unique ids and positive costs', () => {
    expect(new Set(POE1_BENCH_RECIPES.map((r) => r.id)).size).toBe(POE1_BENCH_RECIPES.length);
    for (const r of POE1_BENCH_RECIPES) expect(r.cost).toBeGreaterThan(0);
  });
});

describe('compareMethods', () => {
  it.each([
    // [req, sockets, desired, expected best method]
    // Expected costs (model): 1b 62.5 · chromatic 81.1 · 2b 81.5 · 3b 120
    [[100, 0, 0], 6, [0, 0, 3], '1b'], // several off-colours on pure str: bench wins
    [[100, 0, 0], 4, [0, 0, 1], 'chromatic'], // single off-colour: ~2.6 chroms < 4
    [[100, 0, 0], 6, [4, 1, 1], 'chromatic'], // mostly on-colour: 8.4 vs 19.7
    [[0, 0, 100], 4, [0, 0, 2], 'chromatic'], // on-colour wish: spam is cheapest
    [[50, 50, 0], 4, [1, 1, 0], 'chromatic'], // dual-attribute on-colours: spam
  ] as const)('%j %i sockets %j -> %s', (req, n, want, expected) => {
    expect(best(compareMethods(input([...req], n, [...want])))).toBe(expected);
  });

  it('sorts by expected cost and marks exactly the cheapest', () => {
    const rows = compareMethods(input([100, 0, 0], 6, [1, 1, 2]));
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]?.expectedCost).toBeGreaterThanOrEqual(rows[i - 1]?.expectedCost ?? 0);
    }
    expect(rows.filter((r) => r.best)).toHaveLength(1);
    expect(rows[0]?.best).toBe(true);
  });

  it('only lists recipes that force wanted colours and fit the item', () => {
    expect(ids(compareMethods(input([100, 0, 0], 2, [0, 1, 1])))).toEqual([
      '1b',
      '1g',
      '1g1b',
      'chromatic',
    ]);
    expect(ids(compareMethods(input([100, 0, 0], 3, [0, 0, 0])))).toEqual(['chromatic']);
  });

  it('a recipe forcing every wanted colour is certain: cost = recipe cost, std dev 0', () => {
    const row = compareMethods(input([100, 0, 0], 3, [0, 0, 3])).find((r) => r.id === '3b');
    expect(row?.chance).toBeCloseTo(1, 12);
    expect(row?.expectedCost).toBeCloseTo(120, 9);
    expect(row?.stdDev).toBeCloseTo(0, 9);
  });

  it('expected cost and std dev follow the geometric distribution', () => {
    const row = compareMethods(input([100, 0, 0], 4, [0, 0, 2])).find((r) => r.id === '1b');
    if (!row) throw new Error('1b missing');
    expect(row.expectedCost).toBeCloseTo(4 / row.chance, 9);
    expect(row.stdDev).toBeCloseTo((4 * Math.sqrt(1 - row.chance)) / row.chance, 9);
  });

  it('normalises fractional/negative wishes the same for every row', () => {
    const rows = compareMethods(input([100, 0, 0], 4, [-1, 0, 0.5]));
    const same = compareMethods(input([100, 0, 0], 4, [0, 0, 1]));
    expect(rows).toEqual(same);
  });

  it('impossible wish: no recipe, chromatic Infinity, nothing marked best', () => {
    const rows = compareMethods(input([100, 0, 0], 2, [3, 0, 0]));
    expect(ids(rows)).toEqual(['chromatic']);
    expect(rows[0]?.expectedCost).toBe(Infinity);
    expect(rows[0]?.best).toBe(false);
  });
});

describe('costWithin', () => {
  it('gives the cost by which the first success comes with the asked probability', () => {
    // 11.1% a try: 6 tries for half the time (1 - 0.889^6 = 0.506), 20 for 9 in 10, 40 for 99 in 100.
    const chroma = { chance: 0.111, costPerTry: 1 };
    expect(costWithin(chroma, 0.5)).toBe(6);
    expect(costWithin(chroma, 0.9)).toBe(20);
    expect(costWithin(chroma, 0.99)).toBe(40);
    // A bench recipe costs per try.
    expect(costWithin({ chance: 0.5, costPerTry: 4 }, 0.5)).toBe(4);
    expect(costWithin({ chance: 0.5, costPerTry: 4 }, 0.9)).toBe(16);
  });

  it('is one try when it always works, and endless when it never does', () => {
    expect(costWithin({ chance: 1, costPerTry: 15 }, 0.99)).toBe(15);
    expect(costWithin({ chance: 0, costPerTry: 1 }, 0.5)).toBe(Infinity);
  });
});
