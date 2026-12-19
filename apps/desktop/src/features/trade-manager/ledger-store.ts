// Finished-trade ledger. Main window only; persisted in trade-history.json under `entries` (both
// frozen).
import type { GameId } from '@uberexile/domain';
import {
  appendHistory,
  dropTradeLeagues,
  type HistoryEntry,
  pruneTradeHistory,
  sanitizeHistory,
  type Trade,
  toHistoryEntry,
  tradeLeagues,
} from '@uberexile/domain/whisper-trade';
import type { LeagueDataSource } from '@/core/data/main';
import { createPersistedStore, type PersistedStore, type PersistIo } from '@/core/storage';

export const LEDGER_FILE = 'trade-history.json';
export const LEDGER_KEY = 'entries';

export type LedgerStore = PersistedStore<HistoryEntry[]>;

export function createLedgerStore(io?: PersistIo<HistoryEntry[]>): LedgerStore {
  return createPersistedStore<HistoryEntry[]>({
    file: LEDGER_FILE,
    key: LEDGER_KEY,
    initial: [],
    sanitize: sanitizeHistory,
    // Trades finished before the file was read are merged in, not lost.
    merge: (loaded, early) => appendHistory(loaded, early),
    io,
  });
}

/** The app's ledger; the page reads `tradeLedger.useStore`. */
export const tradeLedger = createLedgerStore();

/** Trades that became `done` between two snapshots. */
export function newlyDone(prev: readonly Trade[], next: readonly Trade[]): Trade[] {
  if (prev === next) return [];
  const before = new Map(prev.map((t) => [t.id, t.state]));
  return next.filter((t) => t.state === 'done' && before.get(t.id) !== 'done');
}

interface TradeSource {
  useStore: {
    subscribe(l: (s: { trades: Trade[] }, prev: { trades: Trade[] }) => void): () => void;
  };
}

/**
 * Loads the ledger, then records every trade that reaches `done`, tagged with the game, and drops
 * trades past the age limit. Returns a disposer.
 */
export function recordLedger(
  source: TradeSource,
  ledger: LedgerStore = tradeLedger,
  game?: () => GameId,
): () => void {
  const stopLedger = ledger.start();
  const unsubscribe = source.useStore.subscribe((s, prev) => {
    const done = newlyDone(prev.trades, s.trades);
    if (done.length === 0) return;
    const entries = done.map((t) => toHistoryEntry(t, t.updatedAt, game?.()));
    const now = Math.max(...entries.map((e) => e.finishedAt));
    ledger.update((e) => appendHistory(pruneTradeHistory(e, now), entries));
  });
  return () => {
    unsubscribe();
    stopLedger();
  };
}

/** The trade history as league data for Settings → Data (list and delete per league). */
export function ledgerLeagueData(ledger: LedgerStore): LeagueDataSource {
  const entries = () => ledger.useStore.getState().value;
  return {
    kind: 'trades',
    leagues: (game) => tradeLeagues(entries(), game),
    total: () => entries().length,
    drop: (game, leagues) => ledger.update((prev) => dropTradeLeagues(prev, game, leagues)),
  };
}
