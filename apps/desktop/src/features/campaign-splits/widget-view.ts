// Overlay-safe: the widget's ticking numbers from the synced run and the time now.
import type { WidgetRun } from './state';

export interface WidgetClock {
  elapsed: number;
  /** Time in the act being played. */
  segment: number;
  /** Share of the act's best segment used, 0..1. */
  fill: number;
  /** Where the best run was in this act at the same time, 0..1; null without one. */
  bestAt: number | null;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function widgetClock(run: WidgetRun, pauseAfterMs: number, now: number): WidgetClock {
  const gap = run.lastAt === null ? 0 : now - run.lastAt;
  const elapsed = run.activeMs + (gap > 0 && gap <= pauseAfterMs ? gap : 0);
  const segment = Math.max(0, elapsed - run.actStart);
  const best = run.bestRunAct;
  return {
    elapsed,
    segment,
    fill: run.bestSegment ? clamp01(segment / run.bestSegment) : 0,
    bestAt: best && best.segment > 0 ? clamp01((elapsed - best.start) / best.segment) : null,
  };
}
