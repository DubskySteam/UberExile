// Run log rows for the dashboard: the runs of one period, newest first, with the live run's
// time, the fastest run marked and each run against its map's average. The period's paces also
// give the live map its best and average. Pure; the page renders it.
import type { GameId } from '@uberexile/domain';
import {
  currentMapRun,
  fastestRun,
  type MapCount,
  type MapHistory,
  type MapPace,
  mapPaces,
  mostRunMaps,
  type SessionState,
  slowestRun,
} from '@uberexile/domain/session';
import type { TrackerPeriod } from './tracker';

/** Rows rendered at most; a league can hold thousands of runs. */
export const MAX_LOG_ROWS = 200;

export interface RunRow {
  /** 1-based position in the period, oldest = 1. */
  index: number;
  name: string;
  areaLevel: number | null;
  startedAt: number;
  /** Time inside, the live visit included for the running run. */
  ms: number;
  deaths: number;
  running: boolean;
  fastest: boolean;
  /** Time against the map's average in the period (negative = quicker); null while running. */
  vsAvgMs: number | null;
}

/** A finished run named for the Fastest / Slowest summary. */
export interface RunPick {
  name: string;
  ms: number;
}

/** The run the player is in: its live time and the map's pace in the period (null: first run). */
export interface LiveRun {
  name: string;
  ms: number;
  pace: MapPace | null;
}

export interface RunLog {
  rows: RunRow[];
  /** Runs in the period (rows may be capped). */
  total: number;
  /** Longest row time, for the duration bars. */
  maxMs: number;
  mostRun: MapCount[];
  fastest: RunPick | null;
  slowest: RunPick | null;
  live: LiveRun | null;
}

export interface RunLogScope {
  period: TrackerPeriod;
  game: GameId;
  league: string;
  /** Start of the 7-day window (local midnight six days ago). */
  weekFrom: number;
}

interface Run {
  name: string;
  areaLevel: number | null;
  startedAt: number;
  activeMs: number;
  deaths?: number;
}

export function runLog(
  session: SessionState,
  history: MapHistory,
  scope: RunLogScope,
  now: number,
): RunLog {
  const { period, game, league, weekFrom } = scope;
  const runs: readonly Run[] =
    period === 'session'
      ? session.maps
      : history.runs.filter(
          (r) =>
            r.game === game && (period === 'week' ? r.startedAt >= weekFrom : r.league === league),
        );
  const live = currentMapRun(session);
  const liveMs = live && session.zone ? live.activeMs + (now - session.zone.enteredAt) : 0;
  const isLive = (r: Run) => live !== null && r.startedAt === live.startedAt;
  const liveAt = live?.startedAt ?? null;
  const fastest = fastestRun(runs, liveAt);
  const slowest = slowestRun(runs, liveAt);
  const paces = mapPaces(runs, liveAt);
  const vsAvg = (r: Run): number | null => {
    const pace = paces.get(r.name);
    return pace && r.activeMs > 0 ? r.activeMs - pace.avgMs : null;
  };
  const rows: RunRow[] = [];
  for (let i = runs.length - 1; i >= 0 && rows.length < MAX_LOG_ROWS; i--) {
    const r = runs[i] as Run;
    const running = isLive(r);
    rows.push({
      index: i + 1,
      name: r.name,
      areaLevel: r.areaLevel,
      startedAt: r.startedAt,
      ms: running ? liveMs : r.activeMs,
      deaths: (running ? live?.deaths : r.deaths) ?? 0,
      running,
      fastest: r === fastest,
      vsAvgMs: running ? null : vsAvg(r),
    });
  }
  return {
    rows,
    total: runs.length,
    maxMs: Math.max(0, ...rows.map((r) => r.ms)),
    mostRun: mostRunMaps(runs),
    fastest: fastest && { name: fastest.name, ms: fastest.activeMs },
    slowest: slowest && { name: slowest.name, ms: slowest.activeMs },
    live: live && { name: live.name, ms: liveMs, pace: paces.get(live.name) ?? null },
  };
}
