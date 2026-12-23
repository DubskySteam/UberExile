// What the Campaign Splits page shows, from the stored runs of one league. Pure; the page draws it.
import type { GameId } from '@uberexile/domain';
import type { SessionState } from '@uberexile/domain/session';
import {
  bestRun,
  compareRun,
  liveElapsedMs,
  numberedRuns,
  progressAt,
  type RunCategory,
  type SplitRow,
  type SplitRun,
  type SplitsComparison,
  type SplitsState,
  sameCategory,
} from '@uberexile/domain/splits';
import { formatClock } from '@/shared/lib/time';

/** Where a new character starts, and so a run. */
export const START_ZONE: Record<GameId, string> = {
  poe1: 'The Twilight Strand',
  poe2: 'The Riverbank',
};

/** Where the campaign ends, and so a run. */
export const END_ZONE: Record<GameId, string> = {
  poe1: 'Karui Shores',
  poe2: 'The Ziggurat Refuge',
};

/** The zone the character is in, for the act label: campaign zones and towns, not maps or hideouts. */
export function campaignZone(s: Pick<SessionState, 'zone'>): string | null {
  return s.zone && (s.zone.kind === 'town' || s.zone.kind === 'other') ? s.zone.name : null;
}

export interface RunEntry {
  run: SplitRun;
  /** Counted in the order the runs started. */
  number: number;
  live: boolean;
  /** The fastest finished run of its category. */
  best: boolean;
}

/** The live run, every finished one and every Hardcore run that died, newest first. */
export function listRuns(s: SplitsState): RunEntry[] {
  const best = (c: RunCategory) => bestRun(s.runs.filter((r) => sameCategory(r.category, c)));
  return numberedRuns(s)
    .map((e) => ({ ...e, best: e.run === best(e.run.category) }))
    .reverse();
}

/** After a run ended (finished, or a Hardcore death): that run, shown until Get ready. */
export function heldRun(s: SplitsState, entries: readonly RunEntry[]): RunEntry | null {
  if (!s.held) return null;
  const end = (e: RunEntry) => e.run.finishedAt ?? e.run.diedAt ?? -1;
  return entries.reduce<RunEntry | null>((m, e) => (end(e) > (m ? end(m) : -1) ? e : m), null);
}

/** A finished run's final time; a Hardcore run's time when it died. */
export function runTime(e: RunEntry): number {
  return e.run.finishedAt !== null ? (e.run.splits.at(-1) ?? 0) : e.run.activeMs;
}

/** `done` reached, `running` the act being played, `died` where a Hardcore run ended, `todo` ahead. */
export type RowState = 'done' | 'running' | 'died' | 'todo';

export interface ViewRow extends SplitRow {
  state: RowState;
}

export interface RunView {
  entry: RunEntry;
  /** The live clock, or the final time. */
  elapsed: number;
  /** The live run's clock stands: the game is closed, or no zone has been entered since. */
  paused: boolean;
  /** The act being played, or the one a Hardcore run died in; null once finished. */
  act: number | null;
  died: boolean;
  /** Against the run compared with, at the last split. */
  delta: { ms: number; afterAct: number } | null;
  /** Running: `segment` is the time in the act so far. To do: `split` is the best run's. */
  rows: ViewRow[];
  /** Share of the running act done, against its best segment (0 when there is none). */
  fill: number;
  /** Where the best run was at this time, 0..1 along all acts; live runs only. */
  bestAt: number | null;
  comparison: SplitsComparison;
  /** Number of the run compared with. */
  bestNumber: number | null;
  /** The shown run is the best one, so it is compared with the next best. */
  isBest: boolean;
  insight: string | null;
}

export function runView(
  s: SplitsState,
  entry: RunEntry,
  entries: readonly RunEntry[],
  game: GameId,
  now: number,
): RunView {
  const { run } = entry;
  const all = [...s.runs, ...(s.live ? [s.live] : [])];
  const comparison = compareRun(run, all, game);
  const done = run.splits.length;
  const finished = run.finishedAt !== null;
  const died = run.diedAt !== null;
  const lastSplit = run.splits.at(-1) ?? 0;
  const elapsed = finished ? lastSplit : entry.live ? (liveElapsedMs(s, now) ?? 0) : run.activeMs;
  const rows = comparison.rows.map((r, i): ViewRow => {
    if (i < done) return { ...r, state: 'done' };
    if (i === done && !finished) {
      return { ...r, state: died ? 'died' : 'running', segment: elapsed - lastSplit };
    }
    return { ...r, state: 'todo', split: r.bestSplit };
  });
  const running = rows[done];
  const last = rows[done - 1];
  const best = comparison.best;
  // Marks only count runs that started before this one: the first run has nothing to say.
  const earlier = all.some((r) => r.startedAt < run.startedAt && r.splits.length > 0);
  return {
    entry,
    elapsed,
    paused: entry.live && s.paused,
    act: finished ? null : (running?.act ?? null),
    died,
    delta:
      last?.vsBest !== null && last?.vsBest !== undefined
        ? { ms: last.vsBest, afterAct: last.act }
        : null,
    rows,
    fill:
      running?.state === 'running' && running.bestSegment
        ? Math.min(1, (running.segment ?? 0) / running.bestSegment)
        : 0,
    bestAt: entry.live && best ? Math.min(1, progressAt(best, elapsed) / rows.length) : null,
    comparison,
    bestNumber: entries.find((e) => e.run === best)?.number ?? null,
    isBest: entry.best,
    insight: earlier
      ? insightFor(rows, died ? ` before Act ${running?.act}` : finished ? '' : ' so far')
      : null,
  };
}

/** Before a run: what the next one races, the best run of the category picked, act by act. */
export function readyView(s: SplitsState, entries: readonly RunEntry[], game: GameId): RunView {
  const run: SplitRun = {
    startedAt: Number.MAX_SAFE_INTEGER,
    seed: -1,
    character: null,
    characterClass: null,
    level: null,
    splits: [],
    deaths: [],
    activeMs: 0,
    finishedAt: null,
    category: s.category,
    diedAt: null,
  };
  const all = [...s.runs, ...(s.live ? [s.live] : [])];
  const comparison = compareRun(run, all, game);
  const best = comparison.best;
  return {
    entry: { run, number: (entries[0]?.number ?? 0) + 1, live: false, best: false },
    elapsed: 0,
    paused: false,
    act: null,
    died: false,
    delta: null,
    rows: comparison.rows.map((r) => ({ ...r, state: 'todo', split: r.bestSplit, mark: null })),
    fill: 0,
    bestAt: null,
    comparison,
    bestNumber: entries.find((e) => e.run === best)?.number ?? null,
    isBest: false,
    insight: null,
  };
}

const over = (r: ViewRow) => (r.segment ?? 0) - (r.bestSegment ?? 0);

/**
 * The act that cost the most against its best segment, or that every act was a new best. `soFar`
 * says which acts count: those so far, or those before a Hardcore death.
 */
function insightFor(rows: readonly ViewRow[], soFar: string): string | null {
  const done = rows.filter((r) => r.state === 'done');
  if (done.length === 0) return null;
  const slower = done.filter((r) => r.mark === 'slower');
  const worst = slower.reduce<ViewRow | null>((w, r) => (!w || over(r) > over(w) ? r : w), null);
  if (!worst)
    return done.every((r) => r.mark === 'best') ? `Every act${soFar} is a new best.` : null;
  const deaths =
    worst.deaths > 0 ? `, with ${worst.deaths} ${worst.deaths === 1 ? 'death' : 'deaths'}` : '';
  const others = done.filter((r) => r !== worst);
  const rest =
    others.length > 0 && others.every((r) => r.mark === 'best')
      ? ` Every other act${soFar} is a new best.`
      : '';
  return `Act ${worst.act} cost you ${formatClock(over(worst))} over your best segment${deaths}.${rest}`;
}
