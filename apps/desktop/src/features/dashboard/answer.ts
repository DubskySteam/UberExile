// The dashboard's answer card in numbers: where the zone timer's bar and its best and average
// marks sit, the card's title, and the one insight about the map the player is in. Pure.
import type { AreaKind, MapPace } from '@uberexile/domain/session';
import { formatDuration } from '@/shared/lib/time';
import type { TrackerPeriod } from './tracker';

/** Room left past the largest time, so the marks never sit on the bar's right end. */
const BAR_HEADROOM = 1.3;

/** Positions on the zone timer's bar, in percent of its width. */
export interface PaceMarks {
  fillPct: number;
  bestPct: number | null;
  avgPct: number | null;
}

export function paceMarks(liveMs: number, pace: MapPace | null): PaceMarks {
  const scale = Math.max(liveMs, pace?.bestMs ?? 0, pace?.avgMs ?? 0) * BAR_HEADROOM;
  const pct = (ms: number) => (scale > 0 ? (ms / scale) * 100 : 0);
  return {
    fillPct: pct(Math.max(0, liveMs)),
    bestPct: pace ? pct(pace.bestMs) : null,
    avgPct: pace ? pct(pace.avgMs) : null,
  };
}

/** Labels closer than this (percent of the bar) would overlap, so they share one label. */
const LABEL_GAP_PCT = 18;
/** A centred label stays this far (percent) inside the bar's ends. */
const LABEL_EDGE_PCT = 8;

/** Where the best and average labels go: one spot each, or one shared spot. */
export type PaceLabels =
  | { merged: false; best: number; avg: number }
  | { merged: true; at: number };

export function paceLabels(bestPct: number, avgPct: number): PaceLabels {
  const clamp = (pct: number) => Math.min(100 - LABEL_EDGE_PCT, Math.max(LABEL_EDGE_PCT, pct));
  return Math.abs(avgPct - bestPct) >= LABEL_GAP_PCT
    ? { merged: false, best: clamp(bestPct), avg: clamp(avgPct) }
    : { merged: true, at: clamp((bestPct + avgPct) / 2) };
}

/** The window the period switch picks, as the end of a sentence. */
export const PERIOD_SCOPE: Record<TrackerPeriod, string> = {
  session: 'this session',
  week: 'in the last 7 days',
  league: 'this league',
};

/** One sentence about the live map against its pace in the period. */
export function paceInsight(
  map: string,
  liveMs: number,
  pace: MapPace | null,
  period: TrackerPeriod,
): string {
  if (!pace) return `Your first ${map} ${PERIOD_SCOPE[period]}.`;
  if (liveMs < pace.bestMs) {
    return `${formatDuration(pace.bestMs - liveMs)} left to beat your fastest ${map}.`;
  }
  if (liveMs < pace.avgMs) {
    return `${formatDuration(pace.avgMs - liveMs)} left to beat your ${map} average.`;
  }
  return `${formatDuration(liveMs - pace.avgMs)} over your ${map} average.`;
}

const KIND_TITLE: Record<AreaKind, string> = {
  map: 'In map',
  hideout: 'In hideout',
  town: 'In town',
  other: 'In zone',
};

/** The answer card's small title: `In map`, `In town`, …; before the first zone, `In zone`. */
export function zoneTitle(kind: AreaKind | null): string {
  return KIND_TITLE[kind ?? 'other'];
}
