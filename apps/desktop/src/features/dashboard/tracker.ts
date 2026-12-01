// Map tracker columns: this session · last 7 days · this league. Pure; the card renders it.
import type { GameId } from '@uberexile/domain';
import {
  averageMapMs,
  type DayCount,
  type MapHistory,
  type MapStats,
  mapStats,
  mapsPerDay,
  type SessionState,
} from '@uberexile/domain/session';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** Map tracker period (the card shows one at a time). */
export const TRACKER_PERIODS = ['session', 'week', 'league'] as const;
export type TrackerPeriod = (typeof TRACKER_PERIODS)[number];

export interface TrackerColumn {
  id: TrackerPeriod;
  label: string;
  stats: MapStats;
}

export interface TrackerData {
  columns: TrackerColumn[];
  /** Last 7 calendar days of the current game (all leagues), oldest first. */
  perDay: DayCount[];
}

export function trackerData(
  session: SessionState,
  history: MapHistory,
  game: GameId,
  league: string,
  now: number,
): TrackerData {
  // Session: maps ÷ session clock time (decided 2026-11-26), live run included in the average.
  const sessionMs = now - session.startedAt;
  const count = session.maps.length;
  const sessionStats: MapStats = {
    count,
    avgMs: averageMapMs(session, now),
    mapsPerHour: sessionMs > 0 && count > 0 ? count / (sessionMs / HOUR_MS) : null,
  };
  // `to` is exclusive; +1 includes a run that started this very millisecond.
  const to = now + 1;
  const perDay = mapsPerDay(history.runs, { game }, now);
  // Same calendar window as the bars (local midnight 6 days ago → now), so totals match.
  const weekFrom = perDay[0]?.dayStart ?? now - 7 * DAY_MS;
  return {
    columns: [
      { id: 'session', label: 'This session', stats: sessionStats },
      { id: 'week', label: 'Last 7 days', stats: mapStats(history, weekFrom, to, { game }) },
      { id: 'league', label: 'This league', stats: mapStats(history, 0, to, { game, league }) },
    ],
    perDay,
  };
}

/** The column for a period; the session column if it is somehow missing. */
export function pickColumn(data: TrackerData, period: TrackerPeriod): TrackerColumn {
  const column = data.columns.find((c) => c.id === period) ?? data.columns[0];
  if (!column) throw new Error('trackerData always has columns');
  return column;
}

/** `12.3` / `4` / `–`. */
export function formatRate(perHour: number | null): string {
  if (perHour === null) return '–';
  return perHour >= 10 ? perHour.toFixed(0) : perHour.toFixed(1);
}
