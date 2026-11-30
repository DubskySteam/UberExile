import { describe, expect, it } from 'vitest';
import { type ChromaticInput, chromaticChance, colorWeights } from './index';

const input = (
  req: [number, number, number],
  socketCount: number,
  want: [number, number, number],
): ChromaticInput => ({
  requirements: { str: req[0], dex: req[1], int: req[2] },
  socketCount,
  desired: { red: want[0], green: want[1], blue: want[2] },
});

/** Reference values from Siveran's calculator. [req, sockets, desired, p, p'] */
const REFERENCE: [[number, number, number], number, [number, number, number], number, number][] = [
  [[1, 1, 1], 1, [1, 0, 0], 0.33333, 0.455669],
  [[100, 0, 0], 1, [1, 0, 0], 0.825, 0.87909],
  [[100, 0, 0], 1, [0, 0, 1], 0.0875, 0.26003],
  [[1, 1, 1], 3, [1, 1, 1], 0.22222, 0.2297],
  [[50, 50, 0], 2, [1, 1, 0], 0.405, 0.46593],
  [[100, 0, 0], 6, [0, 0, 3], 0.01094, 0.01234],
  [[100, 0, 0], 6, [0, 0, 6], 4.488e-7, 5.06e-7],
];

const within = (actual: number, expected: number, rel = 0.005) =>
  expect(Math.abs(actual - expected) / expected).toBeLessThan(rel);

describe('colorWeights', () => {
  it.each([
    [
      [100, 0, 0],
      [0.825, 0.0875, 0.0875],
    ],
    [
      [20, 0, 0],
      [0.675, 0.1625, 0.1625],
    ],
    [
      [50, 50, 0],
      [0.45, 0.45, 0.1],
    ],
    [
      [0, 0, 0],
      [1 / 3, 1 / 3, 1 / 3],
    ],
    [
      [10, 20, 30],
      [1 / 6, 2 / 6, 3 / 6],
    ],
  ] as const)('%j -> %j', (req, expected) => {
    const w = colorWeights({ str: req[0], dex: req[1], int: req[2] });
    expect(w.red).toBeCloseTo(expected[0], 10);
    expect(w.green).toBeCloseTo(expected[1], 10);
    expect(w.blue).toBeCloseTo(expected[2], 10);
    expect(w.red + w.green + w.blue).toBeCloseTo(1, 12);
  });
});

describe('chromaticChance', () => {
  it.each(REFERENCE)('matches reference %j %i sockets %j', (req, n, want, p, pAdj) => {
    const r = chromaticChance(input(req, n, want));
    within(r.rawChance, p);
    within(r.chancePerTry, pAdj);
    expect(r.expectedTries).toBeCloseTo(1 / r.chancePerTry, 10);
  });

  it('pure-str item is near-certain to have at least one red over 6 sockets', () => {
    expect(chromaticChance(input([100, 0, 0], 6, [1, 0, 0])).chancePerTry).toBeGreaterThan(0.99);
  });

  it('nothing desired is certain', () => {
    const r = chromaticChance(input([100, 0, 0], 4, [0, 0, 0]));
    expect(r.chancePerTry).toBe(1);
    expect(r.expectedTries).toBe(1);
  });

  it('no requirements behaves like 1/1/1', () => {
    const none = chromaticChance(input([0, 0, 0], 3, [1, 1, 1]));
    within(none.chancePerTry, chromaticChance(input([1, 1, 1], 3, [1, 1, 1])).chancePerTry, 1e-12);
  });

  it('returns chance 0 / Infinity tries when desired > socketCount', () => {
    const r = chromaticChance(input([100, 0, 0], 3, [2, 1, 1]));
    expect(r.chancePerTry).toBe(0);
    expect(r.expectedTries).toBe(Infinity);
  });

  it('rejects invalid socket counts', () => {
    expect(() => chromaticChance(input([1, 1, 1], 0, [0, 0, 0]))).toThrow(RangeError);
    expect(() => chromaticChance(input([1, 1, 1], 7, [0, 0, 0]))).toThrow(RangeError);
  });

  it('same-colours rule never lowers the chance', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const r = chromaticChance(input([60, 40, 0], n, [0, 0, 1]));
      expect(r.chancePerTry).toBeGreaterThanOrEqual(r.rawChance);
    }
  });
});
