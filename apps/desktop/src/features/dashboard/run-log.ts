// Run log rows for the dashboard: the runs of one period, newest first, with the live run's
// time and the fastest run marked. Pure; the card renders it.
import type { GameId } from '@uberexile/domain';
import {
  currentMapRun,
  fastestRun,
  type MapCount,
  type MapHistory,
  mostRunMaps,
  type SessionState,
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
}

export interface RunLog {
  rows: RunRow[];
  /** Runs in the period (rows may be capped). */
  total: number;
  /** Longest row time, for the duration bars. */
  maxMs: number;
  mostRun: MapCount[];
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
  const fastest = fastestRun(runs, live?.startedAt ?? null);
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
    });
  }
  return {
    rows,
    total: runs.length,
    maxMs: Math.max(0, ...rows.map((r) => r.ms)),
    mostRun: mostRunMaps(runs),
  };
}
