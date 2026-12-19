// Stored data per league, for "delete data from older leagues": only the selected league and the
// last one played before it matter, older leagues can go.
import type { GameId } from '../game';
import { leaguesWithData } from './league-stats';
import type { MapHistory } from './map-runs';

/** How much one kind of data a league holds. `league` is '' when it was never known. */
export interface LeagueCount {
  league: string;
  count: number;
  /** Last activity (epoch ms). */
  lastAt: number;
}

/** Runs per league of `game`, most recently played first; leagues with only play time count 0. */
export function runLeagues(h: MapHistory, game: GameId): LeagueCount[] {
  return leaguesWithData(h, game).map((l) => ({
    league: l.league,
    count: l.runs,
    lastAt: l.lastAt,
  }));
}

/** Map history without the runs and play sessions of `leagues` in `game`. */
export function dropRunLeagues(
  h: MapHistory,
  game: GameId,
  leagues: readonly string[],
): MapHistory {
  const drop = new Set(leagues);
  const keep = (x: { game: GameId; league: string }) => x.game !== game || !drop.has(x.league);
  return { runs: h.runs.filter(keep), spans: h.spans.filter(keep) };
}

/**
 * The leagues to keep: the selected one and the most recently played other one. An unknown
 * league ('') is never kept on its own merit.
 */
export function keptLeagues(
  current: string,
  leagues: readonly { league: string; lastAt: number }[],
): string[] {
  const last = [...leagues]
    .filter((l) => l.league !== current && l.league !== '')
    .sort((a, b) => b.lastAt - a.lastAt)[0];
  return last ? [current, last.league] : [current];
}

/** Merges per-kind counts into one row per league, most recently played first. */
export function mergeLeagueCounts<K extends string>(
  kinds: Readonly<Record<K, readonly LeagueCount[]>>,
): { league: string; lastAt: number; counts: Partial<Record<K, number>> }[] {
  type Row = { league: string; lastAt: number; counts: Partial<Record<K, number>> };
  const byLeague = new Map<string, Row>();
  for (const [kind, list] of Object.entries(kinds) as [K, readonly LeagueCount[]][]) {
    for (const l of list) {
      const row: Row = byLeague.get(l.league) ?? { league: l.league, lastAt: l.lastAt, counts: {} };
      row.lastAt = Math.max(row.lastAt, l.lastAt);
      row.counts[kind] = (row.counts[kind] ?? 0) + l.count;
      byLeague.set(l.league, row);
    }
  }
  return [...byLeague.values()].sort((a, b) => b.lastAt - a.lastAt);
}
