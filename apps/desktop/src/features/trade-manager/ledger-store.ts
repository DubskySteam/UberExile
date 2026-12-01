// Finished-trade ledger. Main window only; persisted in trade-history.json under `entries` (both
// frozen).
import {
  appendHistory,
  type HistoryEntry,
  sanitizeHistory,
  type Trade,
  toHistoryEntry,
} from '@uberexile/domain/whisper-trade';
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

/** Loads the ledger, then records every trade that reaches `done`. Returns a disposer. */
export function recordLedger(source: TradeSource, ledger: LedgerStore = tradeLedger): () => void {
  const stopLedger = ledger.start();
  const unsubscribe = source.useStore.subscribe((s, prev) => {
    const entries = newlyDone(prev.trades, s.trades).map((t) => toHistoryEntry(t, t.updatedAt));
    if (entries.length > 0) ledger.update((e) => appendHistory(e, entries));
  });
  return () => {
    unsubscribe();
    stopLedger();
  };
}
