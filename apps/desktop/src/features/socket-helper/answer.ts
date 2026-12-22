// The answer card's words and marks: the cheapest way, how it is done, the cost that is enough half
// the time / 9 in 10 / 99 in 100 (domain `costWithin`), and one insight against the runner-up.
import { costWithin, type MethodResult } from '@uberexile/domain/sockets';

/** Chromatic Orbs: one decimal below 100, whole above, ∞ when it cannot work. */
export function formatCost(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  return n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(1);
}

/** "11.1%", "0.52%". */
export const formatChance = (p: number) =>
  p >= 0.1 ? `${(p * 100).toFixed(1)}%` : `${(p * 100).toPrecision(2)}%`;

export const isChromatic = (m: MethodResult) => m.id === 'chromatic';

/** How the method is done, under its name. */
export const methodHow = (m: MethodResult) =>
  isChromatic(m)
    ? 'by hand, one at a time'
    : `at the crafting bench, ${m.costPerTry} chromatics a try`;

/** One line comparing the cheapest way with the best of the other kind. */
export function socketInsight(rows: readonly MethodResult[]): string | null {
  const best = rows[0];
  if (!best) return null;
  if (!Number.isFinite(best.expectedCost)) return 'These colours cannot be rolled on this item.';
  if (isChromatic(best)) {
    const bench = rows.find((r) => !isChromatic(r) && Number.isFinite(r.expectedCost));
    return bench
      ? `Chromatics win here. The cheapest bench recipe, ${bench.label.toLowerCase()}, costs ${formatCost(bench.expectedCost)} on average.`
      : 'No bench recipe fits these colours, so chromatics are the way.';
  }
  const chromatic = rows.find(isChromatic);
  const against =
    chromatic && Number.isFinite(chromatic.expectedCost)
      ? `chromatics by hand ${formatCost(chromatic.expectedCost)}`
      : 'chromatics by hand cannot get there';
  return `The bench wins here: ${best.label.toLowerCase()} costs ${formatCost(best.expectedCost)} on average, ${against}.`;
}

export interface CostMark {
  /** Chromatic Orbs that are enough this often. */
  cost: number;
  label: string;
  /** Where on the bar, in percent of its length. */
  at: number;
}

export interface CostSpread {
  /** Bar pieces up to each mark and past the last one, in percent. */
  pieces: number[];
  marks: CostMark[];
}

const ODDS = [
  { p: 0.5, label: 'half the time' },
  { p: 0.9, label: '9 in 10' },
  { p: 0.99, label: '99 in 100' },
] as const;

/** Labels this close (percent of the bar) would overlap: the later one moves right. */
const MIN_GAP = 16;
const EDGE = 7;

/**
 * The bar under the answer: how much is enough half the time, 9 in 10 and 99 in 100 times, on a
 * scale a little past the last. Equal costs share one mark (the surer odds). Null when the way
 * cannot work.
 */
export function costSpread(best: MethodResult): CostSpread | null {
  const costs = ODDS.map((o) => ({ ...o, cost: costWithin(best, o.p) }));
  const last = costs.at(-1)?.cost ?? Infinity;
  if (!Number.isFinite(last) || last <= 0) return null;
  const max = last * 1.125;
  const merged = costs.filter((c, i) => costs[i + 1]?.cost !== c.cost);
  const marks: CostMark[] = [];
  for (const c of merged) {
    const prev = marks.at(-1);
    const want = Math.min(100 - EDGE, Math.max(EDGE, (c.cost / max) * 100));
    marks.push({
      cost: c.cost,
      label: c.label,
      at: prev ? Math.max(want, prev.at + MIN_GAP) : want,
    });
  }
  const ends = merged.map((c) => (c.cost / max) * 100);
  const pieces = [...ends, 100].map((end, i) => end - (i === 0 ? 0 : (ends[i - 1] ?? 0)));
  return { pieces, marks };
}
