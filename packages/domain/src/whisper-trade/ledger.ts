import type { Trade, TradeDirection } from './lifecycle';
import type { Price, TradeRequest } from './types';

// Finished-trade history and totals. Pure; the app persists the list.

export interface HistoryEntry {
  id: string;
  direction: TradeDirection;
  player: string;
  request: TradeRequest;
  /** Epoch ms when the trade was accepted. */
  finishedAt: number;
}

export const MAX_HISTORY = 500;

export function toHistoryEntry(trade: Trade, finishedAt: number): HistoryEntry {
  const { id, direction, player, request } = trade;
  return { id, direction, player, request, finishedAt };
}

/** Adds entries newest first, skipping ids already present, capped at `max`. */
export function appendHistory(
  history: readonly HistoryEntry[],
  entries: readonly HistoryEntry[],
  max = MAX_HISTORY,
): HistoryEntry[] {
  const known = new Set(history.map((e) => e.id));
  const fresh: HistoryEntry[] = [];
  for (const e of entries) {
    if (known.has(e.id)) continue;
    known.add(e.id);
    fresh.push(e);
  }
  if (fresh.length === 0) return history.slice(0, max);
  const sorted = [...fresh].sort((a, b) => b.finishedAt - a.finishedAt);
  return [...sorted, ...history].slice(0, max);
}

/** Currency paid in a trade: listed price for items, the offer for bulk. null when unpriced. */
export const pricePaid = (r: TradeRequest): Price | null => (r.kind === 'item' ? r.price : r.offer);

/** Local calendar day `YYYY-MM-DD`. */
export function localDay(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Light shape check for data read back from disk; drops malformed entries. */
export function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is HistoryEntry =>
      typeof e === 'object' &&
      e !== null &&
      typeof e.id === 'string' &&
      (e.direction === 'incoming' || e.direction === 'outgoing') &&
      typeof e.player === 'string' &&
      typeof e.finishedAt === 'number' &&
      typeof e.request === 'object' &&
      e.request !== null &&
      (e.request.kind === 'item' || e.request.kind === 'bulk'),
  );
}
