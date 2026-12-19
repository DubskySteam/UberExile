// Trades per league, for "delete data from older leagues".
import type { GameId } from '../game';
import { entryLeague, type HistoryEntry } from './ledger';

/** An entry from before trades noted their game belongs to every game. */
const inGame = (e: HistoryEntry, game: GameId) => e.game === undefined || e.game === game;

/** Trades per league of `game`, most recent first. `league` is '' when the whisper had none. */
export function tradeLeagues(
  entries: readonly HistoryEntry[],
  game: GameId,
): { league: string; count: number; lastAt: number }[] {
  const byLeague = new Map<string, { league: string; count: number; lastAt: number }>();
  for (const e of entries) {
    if (!inGame(e, game)) continue;
    const league = entryLeague(e);
    const row = byLeague.get(league) ?? { league, count: 0, lastAt: e.finishedAt };
    row.count += 1;
    row.lastAt = Math.max(row.lastAt, e.finishedAt);
    byLeague.set(league, row);
  }
  return [...byLeague.values()].sort((a, b) => b.lastAt - a.lastAt);
}

/** The history without the trades of `leagues` in `game`. */
export function dropTradeLeagues(
  entries: readonly HistoryEntry[],
  game: GameId,
  leagues: readonly string[],
): HistoryEntry[] {
  const drop = new Set(leagues);
  return entries.filter((e) => !inGame(e, game) || !drop.has(entryLeague(e)));
}
