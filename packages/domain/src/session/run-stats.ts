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

/** The finished run with the most time inside; the same runs count as for `fastestRun`. */
export function slowestRun<T extends RunLike>(
  runs: readonly T[],
  runningStartedAt: number | null = null,
): T | null {
  let worst: T | null = null;
  for (const r of runs) {
    if (r.activeMs <= 0 || r.startedAt === runningStartedAt) continue;
    if (worst === null || r.activeMs > worst.activeMs) worst = r;
  }
  return worst;
}

/** One map's pace over its finished runs. */
export interface MapPace {
  bestMs: number;
  avgMs: number;
  /** Finished runs with time recorded. */
  count: number;
}

/**
 * Best and mean time per map name, over finished runs with time recorded; the running run
 * (`runningStartedAt`) is left out because its time is still growing.
 */
export function mapPaces(
  runs: readonly RunLike[],
  runningStartedAt: number | null = null,
): Map<string, MapPace> {
  const acc = new Map<string, { bestMs: number; totalMs: number; count: number }>();
  for (const r of runs) {
    if (r.activeMs <= 0 || r.startedAt === runningStartedAt) continue;
    const e = acc.get(r.name);
    if (e) {
      e.bestMs = Math.min(e.bestMs, r.activeMs);
      e.totalMs += r.activeMs;
      e.count += 1;
    } else acc.set(r.name, { bestMs: r.activeMs, totalMs: r.activeMs, count: 1 });
  }
  const out = new Map<string, MapPace>();
  for (const [name, e] of acc) {
    out.set(name, { bestMs: e.bestMs, avgMs: e.totalMs / e.count, count: e.count });
  }
  return out;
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
