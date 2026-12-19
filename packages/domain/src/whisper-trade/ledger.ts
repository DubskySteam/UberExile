import { type GameId, isGameId } from '../game';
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
  /** Game the trade happened in; absent in entries stored before it was recorded. */
  game?: GameId;
}

/** Hard cap against a runaway file; the age limit below normally keeps the list far shorter. */
export const MAX_HISTORY = 20_000;
/** Trades older than this are dropped (same as map runs), so the last league stays available. */
export const TRADE_HISTORY_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export function toHistoryEntry(trade: Trade, finishedAt: number, game?: GameId): HistoryEntry {
  const { id, direction, player, request } = trade;
  return game
    ? { id, direction, player, request, finishedAt, game }
    : { id, direction, player, request, finishedAt };
}

/** The league the trade was listed in (from the whisper). */
export const entryLeague = (e: HistoryEntry): string => e.request.league;

/** Drops entries finished more than `maxAgeMs` before `now`. Returns the same list when none go. */
export function pruneTradeHistory(
  history: readonly HistoryEntry[],
  now: number,
  maxAgeMs = TRADE_HISTORY_MAX_AGE_MS,
): readonly HistoryEntry[] {
  const cutoff = now - maxAgeMs;
  return history.some((e) => e.finishedAt < cutoff)
    ? history.filter((e) => e.finishedAt >= cutoff)
    : history;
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
      (e.game === undefined || isGameId(e.game)) &&
      typeof e.request === 'object' &&
      e.request !== null &&
      (e.request.kind === 'item' || e.request.kind === 'bulk'),
  );
}
