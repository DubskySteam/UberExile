// Pieces shared by the session and map run images: one bar per run, run-list rows.
import type { MapHistoryRun } from '@uberexile/domain/session';
import type { Bar, Panel, TextPart } from '../image/spec';
import { clock, timeOfDay } from './format';

interface RunLike {
  startedAt: number;
  activeMs: number;
  deaths?: number;
}

const LEGEND: TextPart[] = [
  { text: '■ ', tone: 'success' },
  { text: 'fastest   ', tone: 'muted' },
  { text: '■ ', tone: 'danger' },
  { text: 'died', tone: 'muted' },
];

/** One bar per run, height = time inside; the fastest green, runs with a death red. */
export function runStrip(title: string, runs: readonly RunLike[], to: number): Panel {
  const timed = runs.filter((r) => r.activeMs > 0);
  const fastest = timed.length > 0 ? Math.min(...timed.map((r) => r.activeMs)) : -1;
  const bars: Bar[] = runs.map((r) => ({
    label: '',
    value: r.activeMs,
    tone: r.activeMs === fastest ? 'success' : (r.deaths ?? 0) > 0 ? 'danger' : 'base',
  }));
  const first = runs[0]?.startedAt;
  return {
    kind: 'bars',
    title,
    bars,
    note: LEGEND,
    axis: [
      first === undefined ? '' : timeOfDay(first),
      'Bar height = run time',
      runs.length > 0 ? timeOfDay(to) : '',
    ],
  };
}

/** The finished run with the least time inside; null when none has time. */
export function quickest<T extends RunLike>(runs: readonly T[]): T | null {
  let best: T | null = null;
  for (const r of runs) if (r.activeMs > 0 && (!best || r.activeMs < best.activeMs)) best = r;
  return best;
}

/** Mean time over runs with time recorded; null when none. */
export function averageMs(runs: readonly RunLike[]): number | null {
  const timed = runs.filter((r) => r.activeMs > 0);
  return timed.length > 0 ? timed.reduce((s, r) => s + r.activeMs, 0) / timed.length : null;
}

export const clockOr = (ms: number | null | undefined): string =>
  ms === null || ms === undefined ? '–' : clock(ms);

export const runDeaths = (runs: readonly MapHistoryRun[]): number =>
  runs.reduce((sum, r) => sum + (r.deaths ?? 0), 0);
