import type { MethodResult } from '@uberexile/domain/sockets';
import { describe, expect, it } from 'vitest';
import { costSpread, formatCost, methodHow, socketInsight } from './answer';

const way = (id: string, label: string, costPerTry: number, chance: number): MethodResult => ({
  id,
  label,
  costPerTry,
  chance,
  expectedCost: chance > 0 ? costPerTry / chance : Infinity,
  stdDev: 0,
  best: false,
});
const chroma = way('chromatic', 'Chromatic Orb', 1, 0.111);
const green = way('1g', 'At least one green', 4, 0.185);

describe('socketInsight', () => {
  it('compares the cheapest way with the best of the other kind', () => {
    expect(socketInsight([chroma, green])).toBe(
      'Chromatics win here. The cheapest bench recipe, at least one green, costs 21.6 on average.',
    );
    const cheapBench = way('1g', 'At least one green', 4, 0.9);
    expect(socketInsight([cheapBench, chroma])).toBe(
      'The bench wins here: at least one green costs 4.4 on average, chromatics by hand 9.0.',
    );
    expect(socketInsight([chroma])).toBe(
      'No bench recipe fits these colours, so chromatics are the way.',
    );
    expect(socketInsight([way('chromatic', 'Chromatic Orb', 1, 0)])).toBe(
      'These colours cannot be rolled on this item.',
    );
  });

  it('says how each way is done', () => {
    expect(methodHow(chroma)).toBe('by hand, one at a time');
    expect(methodHow(green)).toBe('at the crafting bench, 4 chromatics a try');
    expect(formatCost(Infinity)).toBe('∞');
    expect(formatCost(1234.4)).toBe('1,234');
  });
});

describe('costSpread', () => {
  it('marks what is enough half the time, 9 in 10 and 99 in 100 times', () => {
    const s = costSpread(chroma);
    expect(s?.marks.map((m) => [m.cost, m.label])).toEqual([
      [6, 'half the time'],
      [20, '9 in 10'],
      [40, '99 in 100'],
    ]);
    // On a scale of 45: 6 at 13.3%, 20 at 44.4%, 40 at 88.9%.
    expect(s?.marks.map((m) => Math.round(m.at * 10) / 10)).toEqual([13.3, 44.4, 88.9]);
    expect(s?.pieces.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
  });

  it('merges equal costs into the surer mark and keeps labels apart', () => {
    const sure = costSpread(way('x', 'X', 15, 0.95));
    expect(sure?.marks.map((m) => [m.cost, m.label])).toEqual([
      [15, '9 in 10'],
      [30, '99 in 100'],
    ]);
    const close = costSpread(way('x', 'X', 1, 0.6));
    const ats = close?.marks.map((m) => m.at) ?? [];
    for (let i = 1; i < ats.length; i++)
      expect((ats[i] ?? 0) - (ats[i - 1] ?? 0)).toBeGreaterThanOrEqual(16);
    expect(costSpread(way('x', 'X', 1, 0))).toBeNull();
  });
});
