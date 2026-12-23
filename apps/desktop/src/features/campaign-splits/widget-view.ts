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

/** The clock runs on from the last log line while live, and stands while paused. */
export function widgetClock(run: WidgetRun, now: number): WidgetClock {
  const gap = run.lastAt === null || run.paused ? 0 : now - run.lastAt;
  const elapsed = run.activeMs + Math.max(0, gap);
  const segment = Math.max(0, elapsed - run.actStart);
  const best = run.bestRunAct;
  return {
    elapsed,
    segment,
    fill: run.bestSegment ? clamp01(segment / run.bestSegment) : 0,
    bestAt: best && best.segment > 0 ? clamp01((elapsed - best.start) / best.segment) : null,
  };
}
