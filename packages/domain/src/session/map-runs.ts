// Persisted map-run history and play-session spans. Pure; the app stores the result in
// `map-history.json`.
import { GAME_IDS, type GameId } from '../game';
import type { MapRun, SessionCharacter, SessionState } from './session';

export interface MapHistoryRun {
  game: GameId;
  /** Selected/auto league at run start (the log does not say which league a character is in). */
  league: string;
  name: string;
  areaId: string | null;
  areaLevel: number | null;
  /** Key together with `game`: portal re-entries update the same run. */
  startedAt: number;
  activeMs: number;
  /** Own deaths inside the run; absent in runs stored before deaths were counted. */
  deaths?: number;
  /** The character at run start; absent in runs stored before it was recorded. */
  character?: SessionCharacter;
}

/** Clock time of one play session: first → last log event (maps/hour uses this, not 24 h/day). */
export interface PlaySpan {
  game: GameId;
  league: string;
  startedAt: number;
  lastEventAt: number;
}

export interface MapHistory {
  runs: MapHistoryRun[];
  spans: PlaySpan[];
}

export interface MapStats {
  count: number;
  /** Over runs with time recorded (left at least once); null if none. */
  avgMs: number | null;
  /** null without any play time in the window. */
  mapsPerHour: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const HISTORY_MAX_AGE_MS = 365 * DAY_MS;
/** A gap without log events longer than this starts a new play span (AFK time is not play time). */
export const SPAN_GAP_MS = 30 * 60 * 1000;

export const EMPTY_MAP_HISTORY: MapHistory = { runs: [], spans: [] };

/**
 * Insert or update by game + startedAt; an existing run keeps its league and character (both
 * tagged at run start).
 */
export function upsertRun(runs: readonly MapHistoryRun[], run: MapHistoryRun): MapHistoryRun[] {
  const i = runs.findIndex((r) => r.game === run.game && r.startedAt === run.startedAt);
  if (i < 0) return [...runs, run].sort((a, b) => a.startedAt - b.startedAt);
  const out = runs.slice();
  const old = runs[i] as MapHistoryRun;
  const character = old.character ?? run.character;
  out[i] = { ...run, league: old.league, ...(character ? { character } : {}) };
  return out;
}

/** Extends the newest span of game + league if the last event was recent, else opens a new one. */
export function touchSpan(
  spans: readonly PlaySpan[],
  game: GameId,
  league: string,
  now: number,
  gapMs = SPAN_GAP_MS,
): PlaySpan[] {
  let i = -1;
  for (let j = spans.length - 1; j >= 0; j--) {
    if ((spans[j] as PlaySpan).game === game) {
      i = j;
      break;
    }
  }
  const last = spans[i];
  if (
    last &&
    last.league === league &&
    now >= last.lastEventAt &&
    now - last.lastEventAt <= gapMs
  ) {
    const out = spans.slice();
    out[i] = { ...last, lastEventAt: now };
    return out;
  }
  return [...spans, { game, league, startedAt: now, lastEventAt: now }];
}

/** Drops runs started and spans ended more than `maxAgeMs` before `now`. */
export function pruneHistory(
  h: MapHistory,
  now: number,
  maxAgeMs = HISTORY_MAX_AGE_MS,
): MapHistory {
  const cutoff = now - maxAgeMs;
  return {
    runs: h.runs.filter((r) => r.startedAt >= cutoff),
    spans: h.spans.filter((s) => s.lastEventAt >= cutoff),
  };
}

/**
 * Map runs that changed between two session snapshots (started, left with updated time, or a
 * death inside).
 * A reset (new `startedAt`) yields nothing.
 */
export function changedMapRuns(prev: SessionState, next: SessionState): MapRun[] {
  if (prev.startedAt !== next.startedAt || prev.maps === next.maps) return [];
  const before = new Map(prev.maps.map((m) => [m.startedAt, m]));
  return next.maps.filter((m) => {
    const b = before.get(m.startedAt);
    return b === undefined || b.activeMs !== m.activeMs || b.deaths !== m.deaths;
  });
}

export interface HistoryFilter {
  game: GameId;
  /** Omit for all leagues. */
  league?: string;
}

/** Runs started in [from, to) + clock time of the spans clipped to that window. */
export function mapStats(h: MapHistory, from: number, to: number, filter: HistoryFilter): MapStats {
  const match = (x: { game: GameId; league: string }) =>
    x.game === filter.game && (filter.league === undefined || x.league === filter.league);
  const runs = h.runs.filter((r) => match(r) && r.startedAt >= from && r.startedAt < to);
  let playMs = 0;
  for (const s of h.spans) {
    if (!match(s)) continue;
    playMs += Math.max(0, Math.min(s.lastEventAt, to) - Math.max(s.startedAt, from));
  }
  const count = runs.length;
  // A run is stored at entry with 0 ms; until it is left it would drag the average down.
  const timed = runs.filter((r) => r.activeMs > 0);
  const avgMs =
    timed.length > 0 ? timed.reduce((sum, r) => sum + r.activeMs, 0) / timed.length : null;
  const mapsPerHour = playMs > 0 ? count / (playMs / 3_600_000) : null;
  return { count, avgMs, mapsPerHour };
}

const isGame = (v: unknown): v is GameId => GAME_IDS.includes(v as GameId);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numOrNull = (v: unknown) => v === null || isNum(v);
const isCharacter = (v: unknown): v is SessionCharacter =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as SessionCharacter).name === 'string' &&
  ((v as SessionCharacter).characterClass === null ||
    typeof (v as SessionCharacter).characterClass === 'string') &&
  numOrNull((v as SessionCharacter).level);

/** Disk value → valid history; malformed entries are dropped. */
export function sanitizeMapHistory(raw: unknown): MapHistory {
  if (typeof raw !== 'object' || raw === null) return EMPTY_MAP_HISTORY;
  const { runs, spans } = raw as Record<string, unknown>;
  return {
    runs: (Array.isArray(runs) ? runs : []).filter(
      (r): r is MapHistoryRun =>
        typeof r === 'object' &&
        r !== null &&
        isGame(r.game) &&
        typeof r.league === 'string' &&
        typeof r.name === 'string' &&
        (r.areaId === null || typeof r.areaId === 'string') &&
        numOrNull(r.areaLevel) &&
        isNum(r.startedAt) &&
        isNum(r.activeMs) &&
        (r.deaths === undefined || isNum(r.deaths)) &&
        (r.character === undefined || isCharacter(r.character)),
    ),
    spans: (Array.isArray(spans) ? spans : []).filter(
      (s): s is PlaySpan =>
        typeof s === 'object' &&
        s !== null &&
        isGame(s.game) &&
        typeof s.league === 'string' &&
        isNum(s.startedAt) &&
        isNum(s.lastEventAt),
    ),
  };
}

export interface DayCount {
  /** Local midnight. */
  dayStart: number;
  count: number;
}

/** Runs per local calendar day for the last `days` days including today, oldest first. */
export function mapsPerDay(
  runs: readonly MapHistoryRun[],
  filter: HistoryFilter,
  now: number,
  days = 7,
): DayCount[] {
  const out: DayCount[] = [];
  for (let i = days - 1; i >= 0; i--) {
    // setDate steps calendar days, so DST days (23 h / 25 h) stay correct.
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - i);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const from = start.getTime();
    const to = end.getTime();
    const count = runs.filter(
      (r) =>
        r.game === filter.game &&
        (filter.league === undefined || r.league === filter.league) &&
        r.startedAt >= from &&
        r.startedAt < to,
    ).length;
    out.push({ dayStart: from, count });
  }
  return out;
}
