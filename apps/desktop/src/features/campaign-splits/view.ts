// What the Campaign Splits page shows, from the stored runs of one league. Pure; the page draws it.
import type { GameId } from '@uberexile/domain';
import type { SessionState } from '@uberexile/domain/session';
import {
  bestRun,
  compareRun,
  liveElapsedMs,
  progressAt,
  type SplitRow,
  type SplitRun,
  type SplitsComparison,
  type SplitsState,
} from '@uberexile/domain/splits';
import { formatClock } from '@/shared/lib/time';

/** The zone the character is in, for the act label: campaign zones and towns, not maps or hideouts. */
export function campaignZone(s: Pick<SessionState, 'zone'>): string | null {
  return s.zone && (s.zone.kind === 'town' || s.zone.kind === 'other') ? s.zone.name : null;
}

export interface RunEntry {
  run: SplitRun;
  /** Counted in the order the runs started. */
  number: number;
  live: boolean;
  /** The fastest finished run. */
  best: boolean;
}

/** The live run and every finished one, newest first. */
export function listRuns(s: SplitsState): RunEntry[] {
  const finished = s.runs.filter((r) => r.finishedAt !== null);
  const best = bestRun(finished);
  return [...finished, ...(s.live ? [s.live] : [])]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((run, i) => ({ run, number: i + 1, live: run === s.live, best: run === best }))
    .reverse();
}

/** `done` reached, `running` the act being played, `todo` still ahead. */
export type RowState = 'done' | 'running' | 'todo';

export interface ViewRow extends SplitRow {
  state: RowState;
}

export interface RunView {
  entry: RunEntry;
  /** The live clock, or the final time. */
  elapsed: number;
  /** The act being played; null once finished. */
  act: number | null;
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
  const lastSplit = run.splits.at(-1) ?? 0;
  const elapsed = finished ? lastSplit : entry.live ? (liveElapsedMs(s, now) ?? 0) : run.activeMs;
  const rows = comparison.rows.map((r, i): ViewRow => {
    if (i < done) return { ...r, state: 'done' };
    if (i === done && !finished) return { ...r, state: 'running', segment: elapsed - lastSplit };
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
    act: finished ? null : (running?.act ?? null),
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
    insight: earlier ? insightFor(rows, !finished) : null,
  };
}

const over = (r: ViewRow) => (r.segment ?? 0) - (r.bestSegment ?? 0);

/** The act that cost the most against its best segment, or that every act was a new best. */
function insightFor(rows: readonly ViewRow[], live: boolean): string | null {
  const done = rows.filter((r) => r.state === 'done');
  if (done.length === 0) return null;
  const soFar = live ? ' so far' : '';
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
