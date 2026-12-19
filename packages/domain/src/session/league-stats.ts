// Numbers over stored map history for exports and league views: runs in a window, leagues with
// data, characters, earlier play sessions. Pure.
import type { GameId } from '../game';
import type { HistoryFilter, MapHistory, MapHistoryRun, PlaySpan } from './map-runs';

export interface RunFilter extends HistoryFilter {
  /** Only runs of this character name; runs stored without a character never match. */
  character?: string;
}

const matches = (r: MapHistoryRun, f: RunFilter): boolean =>
  r.game === f.game &&
  (f.league === undefined || r.league === f.league) &&
  (f.character === undefined || r.character?.name === f.character);

/** Runs started in [from, to), oldest first. */
export function runsInRange(
  runs: readonly MapHistoryRun[],
  from: number,
  to: number,
  filter: RunFilter,
): MapHistoryRun[] {
  return runs
    .filter((r) => matches(r, filter) && r.startedAt >= from && r.startedAt < to)
    .sort((a, b) => a.startedAt - b.startedAt);
}

/** Finished runs (time recorded), quickest first, at most `limit`. */
export function fastestRuns(runs: readonly MapHistoryRun[], limit = 5): MapHistoryRun[] {
  return runs
    .filter((r) => r.activeMs > 0)
    .sort((a, b) => a.activeMs - b.activeMs || a.startedAt - b.startedAt)
    .slice(0, limit);
}

export interface MapDeaths {
  name: string;
  deaths: number;
  runs: number;
}

/** Maps with at least one death, most deaths first (ties by name), at most `limit`. */
export function deathsPerMap(runs: readonly MapHistoryRun[], limit = 5): MapDeaths[] {
  const byName = new Map<string, MapDeaths>();
  for (const r of runs) {
    const e = byName.get(r.name) ?? { name: r.name, deaths: 0, runs: 0 };
    e.runs += 1;
    e.deaths += r.deaths ?? 0;
    byName.set(r.name, e);
  }
  return [...byName.values()]
    .filter((e) => e.deaths > 0)
    .sort((a, b) => b.deaths - a.deaths || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export interface PeriodCount {
  /** Local midnight of the day, or of the Monday that starts the week. */
  start: number;
  count: number;
}

const midnight = (ms: number): Date => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Runs per local calendar day, only days with runs, oldest first. */
export function runsPerDay(runs: readonly MapHistoryRun[]): PeriodCount[] {
  const byDay = new Map<number, number>();
  for (const r of runs) {
    const key = midnight(r.startedAt).getTime();
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  return [...byDay].map(([start, count]) => ({ start, count })).sort((a, b) => a.start - b.start);
}

/** The day with the most runs (the earliest on a tie); null without runs. */
export function bestDay(runs: readonly MapHistoryRun[]): PeriodCount | null {
  let best: PeriodCount | null = null;
  for (const d of runsPerDay(runs)) if (!best || d.count > best.count) best = d;
  return best;
}

/**
 * Runs per week (Monday to Sunday, local time) from the week of `from` to the week of `to - 1`,
 * oldest first, empty weeks included so a chart keeps its spacing.
 */
export function runsPerWeek(
  runs: readonly MapHistoryRun[],
  from: number,
  to: number,
): PeriodCount[] {
  const monday = (ms: number): Date => {
    const d = midnight(ms);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  };
  const weeks: PeriodCount[] = [];
  const last = monday(Math.max(from, to - 1)).getTime();
  const d = monday(from);
  for (let i = 0; i < 60 && d.getTime() <= last; i++) {
    weeks.push({ start: d.getTime(), count: 0 });
    d.setDate(d.getDate() + 7);
  }
  for (const r of runs) {
    if (r.startedAt < from || r.startedAt >= to) continue;
    const key = monday(r.startedAt).getTime();
    const w = weeks.find((x) => x.start === key);
    if (w) w.count += 1;
  }
  return weeks;
}

export interface LeagueActivity {
  league: string;
  /** First and last activity (runs and play spans). */
  firstAt: number;
  lastAt: number;
  runs: number;
}

/** Leagues of `game` with any run or play span, most recently played first. */
export function leaguesWithData(h: MapHistory, game: GameId): LeagueActivity[] {
  const byLeague = new Map<string, LeagueActivity>();
  const touch = (league: string, first: number, last: number, run: boolean) => {
    const e = byLeague.get(league) ?? { league, firstAt: first, lastAt: last, runs: 0 };
    e.firstAt = Math.min(e.firstAt, first);
    e.lastAt = Math.max(e.lastAt, last);
    if (run) e.runs += 1;
    byLeague.set(league, e);
  };
  for (const r of h.runs) if (r.game === game) touch(r.league, r.startedAt, r.startedAt, true);
  for (const s of h.spans) if (s.game === game) touch(s.league, s.startedAt, s.lastEventAt, false);
  return [...byLeague.values()].sort((a, b) => b.lastAt - a.lastAt);
}

/** The most recently played league other than `current`; null when there is none. */
export function lastLeague(h: MapHistory, game: GameId, current: string): LeagueActivity | null {
  return leaguesWithData(h, game).find((l) => l.league !== current) ?? null;
}

export interface CharacterRuns {
  name: string;
  characterClass: string | null;
  /** Highest level seen at a run start; null when never known. */
  level: number | null;
  runs: number;
}

/** Characters seen in the runs, highest level first (then most runs, then name). */
export function charactersInRuns(runs: readonly MapHistoryRun[]): CharacterRuns[] {
  const byName = new Map<string, CharacterRuns>();
  for (const r of runs) {
    const c = r.character;
    if (!c) continue;
    const e = byName.get(c.name) ?? { name: c.name, characterClass: null, level: null, runs: 0 };
    e.runs += 1;
    e.characterClass = c.characterClass ?? e.characterClass;
    if (c.level !== null && (e.level === null || c.level > e.level)) e.level = c.level;
    byName.set(c.name, e);
  }
  return [...byName.values()].sort(
    (a, b) => (b.level ?? 0) - (a.level ?? 0) || b.runs - a.runs || a.name.localeCompare(b.name),
  );
}

/** Play sessions (spans) of `game`, newest first. */
export function playSessions(h: MapHistory, game: GameId): PlaySpan[] {
  return h.spans.filter((s) => s.game === game).sort((a, b) => b.startedAt - a.startedAt);
}

export interface SpanNumbers {
  runs: MapHistoryRun[];
  playMs: number;
  deaths: number;
  /** Level at the first and the last run with a known level; null when none is known. */
  levelFrom: number | null;
  levelTo: number | null;
}

/** Runs, play time, deaths and level range of one play session. */
export function spanNumbers(h: MapHistory, span: PlaySpan): SpanNumbers {
  const runs = runsInRange(h.runs, span.startedAt, span.lastEventAt + 1, {
    game: span.game,
    league: span.league,
  });
  const levels = runs.map((r) => r.character?.level ?? null).filter((l) => l !== null);
  return {
    runs,
    playMs: span.lastEventAt - span.startedAt,
    deaths: runs.reduce((sum, r) => sum + (r.deaths ?? 0), 0),
    levelFrom: levels[0] ?? null,
    levelTo: levels.at(-1) ?? null,
  };
}
