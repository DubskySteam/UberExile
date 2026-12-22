// A run against the others: segments, best run, best segments and sum of best.
import type { GameId } from '../game';
import { campaignFor } from './campaign';
import { type SplitRun, type SplitsState, sameCategory } from './splits';

export interface SplitRow {
  act: number;
  /** Play time at this split; null until reached. */
  split: number | null;
  /** This act alone. */
  segment: number | null;
  /** Split minus the best run's split: below 0 is ahead. */
  vsBest: number | null;
  /** The best run's split, also for acts not reached yet. */
  bestSplit: number | null;
  /** The fastest this act has gone, this run included. */
  bestSegment: number | null;
  /**
   * `best`: faster than every run that started before it (or the first time); `slower`: slower
   * than their best. Later runs don't count, so an old run keeps the marks it earned.
   */
  mark: 'best' | 'slower' | null;
  deaths: number;
}

export interface SplitsComparison {
  rows: SplitRow[];
  /** The fastest other finished run. */
  best: SplitRun | null;
  /** Sum of the best segments, this run's included; null until every act has one. */
  sumOfBest: number | null;
  /** Best run minus sum of best: what a run of all best segments would save. */
  possibleSave: number | null;
}

/** Time of each act reached. */
export function segments(run: SplitRun): number[] {
  return run.splits.map((t, i) => t - (i === 0 ? 0 : (run.splits[i - 1] as number)));
}

/** The finished run with the lowest total. */
export function bestRun(runs: readonly SplitRun[]): SplitRun | null {
  let best: SplitRun | null = null;
  for (const r of runs) {
    if (r.finishedAt === null) continue;
    if (!best || total(r) < total(best)) best = r;
  }
  return best;
}

/** The fastest time per act over all runs, finished or not; null for an act nobody reached. */
export function bestSegments(runs: readonly SplitRun[], count: number): (number | null)[] {
  const best: (number | null)[] = Array.from({ length: count }, () => null);
  for (const r of runs) {
    segments(r)
      .slice(0, count)
      .forEach((t, i) => {
        const b = best[i] ?? null;
        if (b === null || t < b) best[i] = t;
      });
  }
  return best;
}

export interface NumberedRun {
  run: SplitRun;
  /** Counted from 1 in the order the runs started. */
  number: number;
  live: boolean;
}

/**
 * The runs a player sees, oldest first: every finished run, every Hardcore run that died and the
 * live one. Unfinished runs of other characters wait to be picked up again and get no number
 * until then.
 */
export function numberedRuns(s: SplitsState): NumberedRun[] {
  const ended = s.runs.filter((r) => r.finishedAt !== null || r.diedAt !== null);
  return [...ended, ...(s.live ? [s.live] : [])]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((run, i) => ({ run, number: i + 1, live: run === s.live }));
}

/**
 * `run` against every other run of its category in `runs` (the run itself is left out by its
 * start): a Hardcore SSF run only races Hardcore SSF runs.
 */
export function compareRun(
  run: SplitRun,
  runs: readonly SplitRun[],
  game: GameId,
): SplitsComparison {
  const acts = campaignFor(game).splits;
  const others = runs.filter(
    (r) => r.startedAt !== run.startedAt && sameCategory(r.category, run.category),
  );
  const best = bestRun(others);
  const earlierBest = bestSegments(
    others.filter((r) => r.startedAt < run.startedAt),
    acts.length,
  );
  const bestSegs = bestSegments([...others, run], acts.length);
  const segs = segments(run);
  const rows = acts.map((a, i): SplitRow => {
    const split = run.splits[i] ?? null;
    const segment = segs[i] ?? null;
    const bestSplit = best?.splits[i] ?? null;
    const bestSegment = bestSegs[i] ?? null;
    return {
      act: a.act,
      split,
      segment,
      vsBest: split !== null && bestSplit !== null ? split - bestSplit : null,
      bestSplit,
      bestSegment,
      mark: markOf(segment, earlierBest[i] ?? null),
      deaths: run.deaths[i] ?? 0,
    };
  });
  const sumOfBest = bestSegs.every((t) => t !== null)
    ? bestSegs.reduce<number>((sum, t) => sum + (t ?? 0), 0)
    : null;
  const possibleSave = best && sumOfBest !== null ? total(best) - sumOfBest : null;
  return { rows, best, sumOfBest, possibleSave };
}

/** Acts done at `ms` of play, with the share of the act in progress (6.2 = a fifth into act 7). */
export function progressAt(run: SplitRun, ms: number): number {
  let from = 0;
  for (const [i, split] of run.splits.entries()) {
    if (ms < split) return i + (ms - from) / (split - from || 1);
    from = split;
  }
  return run.splits.length;
}

function markOf(segment: number | null, best: number | null): SplitRow['mark'] {
  if (segment === null) return null;
  if (best === null || segment < best) return 'best';
  return segment > best ? 'slower' : null;
}

function total(run: SplitRun): number {
  return run.splits.at(-1) ?? 0;
}
