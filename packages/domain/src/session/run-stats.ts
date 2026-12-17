// Per-run numbers for the run log: fastest run and most-run maps. Pure; works on session runs
// and on stored history runs alike.

interface RunLike {
  name: string;
  startedAt: number;
  activeMs: number;
}

/**
 * The finished run with the least time inside. `runningStartedAt` is the run the player is in
 * now (its time is still growing, so it can't count); runs without recorded time are skipped.
 */
export function fastestRun<T extends RunLike>(
  runs: readonly T[],
  runningStartedAt: number | null = null,
): T | null {
  let best: T | null = null;
  for (const r of runs) {
    if (r.activeMs <= 0 || r.startedAt === runningStartedAt) continue;
    if (best === null || r.activeMs < best.activeMs) best = r;
  }
  return best;
}

export interface MapCount {
  name: string;
  count: number;
  /** Mean time over the runs with time recorded; null if none. */
  avgMs: number | null;
}

/** Runs grouped by map name, most run first (ties by name), at most `limit`. */
export function mostRunMaps(runs: readonly RunLike[], limit = 5): MapCount[] {
  const byName = new Map<string, { count: number; timed: number; totalMs: number }>();
  for (const r of runs) {
    const e = byName.get(r.name) ?? { count: 0, timed: 0, totalMs: 0 };
    e.count += 1;
    if (r.activeMs > 0) {
      e.timed += 1;
      e.totalMs += r.activeMs;
    }
    byName.set(r.name, e);
  }
  return [...byName]
    .map(([name, e]) => ({ name, count: e.count, avgMs: e.timed > 0 ? e.totalMs / e.timed : null }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}
