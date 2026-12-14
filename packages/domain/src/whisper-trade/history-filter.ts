// Search and sold/bought filter for the finished-trade history. Pure.
import type { HistoryEntry } from './ledger';

export const HISTORY_SIDES = ['all', 'sold', 'bought'] as const;
export type HistorySide = (typeof HISTORY_SIDES)[number];

export interface HistoryQuery {
  /** Case-insensitive text matched against the item and the player; blank = everything. */
  text: string;
  side: HistorySide;
}

const itemOf = (e: HistoryEntry): string =>
  e.request.kind === 'item' ? e.request.item : e.request.want.item;

/** Entries matching the query, in the order given. Sold = incoming, bought = outgoing. */
export function filterHistory(
  entries: readonly HistoryEntry[],
  { text, side }: HistoryQuery,
): HistoryEntry[] {
  const needle = text.trim().toLowerCase();
  return entries.filter(
    (e) =>
      (side === 'all' || (side === 'sold') === (e.direction === 'incoming')) &&
      (needle === '' ||
        itemOf(e).toLowerCase().includes(needle) ||
        e.player.toLowerCase().includes(needle)),
  );
}
