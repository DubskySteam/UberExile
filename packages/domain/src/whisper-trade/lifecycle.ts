import type { TradeRequest } from './types';

// Trade lifecycle state machine, pure.
// new → invited → in-area → trading → done; kick → declined; ✕ → dismissed.

export type TradeDirection = 'incoming' | 'outgoing';
export type TradeState =
  | 'new'
  | 'invited'
  | 'in-area'
  | 'trading'
  | 'done'
  | 'declined'
  | 'dismissed';

export interface Trade {
  id: string;
  direction: TradeDirection;
  player: string;
  request: TradeRequest;
  state: TradeState;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
  /** Text of the latest whisper exchanged with this player about this trade. */
  lastWhisper: string;
}

export interface TradeBook {
  /** Newest first. */
  trades: Trade[];
  /** A "Trade accepted." that closed no trade yet; a thanks whisper soon after names the seller. */
  acceptedAt?: number;
}

export type TradeInput =
  /** Log: whisper received (incoming) or sent (outgoing); `request` null for non-trade text. */
  | {
      type: 'whisper';
      direction: TradeDirection;
      player: string;
      text: string;
      request: TradeRequest | null;
      at: number;
    }
  | { type: 'player-joined'; player: string; at: number }
  | { type: 'player-left'; player: string; at: number }
  | { type: 'trade-accepted'; at: number }
  | { type: 'trade-cancelled'; at: number }
  /** User clicks (the button sends the chat command; this only records it). */
  | { type: 'invited' | 'trade-requested' | 'kicked' | 'dismissed'; id: string; at: number };

export const EMPTY_TRADE_BOOK: TradeBook = { trades: [] };
/** Oldest trades beyond this are dropped. */
export const MAX_TRADES = 100;
/** How long after an unmatched "Trade accepted." a whisper to a seller still closes the purchase. */
export const THANKS_WINDOW_MS = 60_000;
/** An older purchase is left alone by "Trade accepted.": likely abandoned, and the trade is another. */
export const PURCHASE_MAX_AGE_MS = 15 * 60_000;

/**
 * A purchase never gets past new/invited from the log: the seller's invite and trade window aren't
 * logged, and joining their hideout logs no "has joined the area".
 */
const WAITING: readonly TradeState[] = ['new', 'invited'];
const isWaitingPurchase = (t: Trade): boolean =>
  t.direction === 'outgoing' && WAITING.includes(t.state);

const CLOSED: ReadonlySet<TradeState> = new Set(['done', 'declined', 'dismissed']);
export const isOpenTrade = (t: Trade): boolean => !CLOSED.has(t.state);

/** Same trade request ignoring the free-text note. */
function sameRequest(a: TradeRequest, b: TradeRequest): boolean {
  return JSON.stringify({ ...a, note: null }) === JSON.stringify({ ...b, note: null });
}

/** Move every trade matching `pick` from one of `from` to `to`. */
function transition(
  book: TradeBook,
  at: number,
  to: TradeState,
  from: readonly TradeState[],
  pick: (t: Trade) => boolean,
): TradeBook {
  let changed = false;
  const trades = book.trades.map((t) => {
    if (!from.includes(t.state) || !pick(t)) return t;
    changed = true;
    return { ...t, state: to, updatedAt: at };
  });
  return changed ? { ...book, trades } : book;
}

/** Move only the newest trade in one of `from` (the trade window does not name the player). */
function transitionNewest(
  book: TradeBook,
  at: number,
  to: TradeState,
  from: readonly TradeState[],
): TradeBook {
  for (const state of from) {
    const target = book.trades.find((t) => t.state === state);
    if (target) return transition(book, at, to, [state], (t) => t.id === target.id);
  }
  return book;
}

function onWhisper(book: TradeBook, input: Extract<TradeInput, { type: 'whisper' }>): TradeBook {
  const { direction, player, text, request, at } = input;
  const touch = (pick: (t: Trade) => boolean): TradeBook | null => {
    const target = book.trades.find((t) => isOpenTrade(t) && pick(t));
    if (!target) return null;
    return {
      ...book,
      trades: book.trades.map((t) =>
        t === target ? { ...t, lastWhisper: text, updatedAt: at } : t,
      ),
    };
  };
  if (!request) {
    const thanks = direction === 'outgoing' ? closeThanked(book, player, text, at) : null;
    return thanks ?? touch((t) => t.player === player) ?? book;
  }
  // Duplicate trade whisper: merge into the open trade instead of adding a card.
  const merged = touch(
    (t) => t.player === player && t.direction === direction && sameRequest(t.request, request),
  );
  if (merged) return merged;
  const base = `${direction}:${player}:${at}`;
  const taken = new Set(book.trades.map((t) => t.id));
  let id = base;
  for (let n = 1; taken.has(id); n++) id = `${base}:${n}`;
  const trade: Trade = {
    id,
    direction,
    player,
    request,
    state: 'new',
    createdAt: at,
    updatedAt: at,
    lastWhisper: text,
  };
  return { ...book, trades: [trade, ...book.trades].slice(0, MAX_TRADES) };
}

/** Our whisper to a seller right after an unmatched "Trade accepted." closes that purchase. */
function closeThanked(book: TradeBook, player: string, text: string, at: number): TradeBook | null {
  if (book.acceptedAt === undefined || !(at - book.acceptedAt <= THANKS_WINDOW_MS)) return null;
  const target = book.trades.find((t) => t.player === player && isWaitingPurchase(t));
  if (!target) return null;
  return withoutAccepted({
    ...book,
    trades: book.trades.map((t) =>
      t === target ? { ...t, state: 'done', lastWhisper: text, updatedAt: at } : t,
    ),
  });
}

function onAccepted(book: TradeBook, at: number): TradeBook {
  const closed = transitionNewest(book, at, 'done', ['trading', 'in-area']);
  if (closed !== book) return withoutAccepted(closed);
  // Only one purchase waiting: it must be this one.
  const waiting = book.trades.filter(
    (t) => isWaitingPurchase(t) && at - t.updatedAt <= PURCHASE_MAX_AGE_MS,
  );
  const [only] = waiting;
  if (!only) return book;
  if (waiting.length === 1) {
    return withoutAccepted(transition(book, at, 'done', WAITING, (t) => t.id === only.id));
  }
  return { ...book, acceptedAt: at };
}

function withoutAccepted({ acceptedAt: _, ...book }: TradeBook): TradeBook {
  return book;
}

export function reduceTrades(book: TradeBook, input: TradeInput): TradeBook {
  const { at } = input;
  switch (input.type) {
    case 'whisper':
      return onWhisper(book, input);
    case 'player-joined':
      return transition(book, at, 'in-area', ['new', 'invited'], (t) => t.player === input.player);
    // Left before the trade finished: back to invited (still in the party); the user can kick or re-trade.
    case 'player-left':
      return transition(
        book,
        at,
        'invited',
        ['in-area', 'trading'],
        (t) => t.player === input.player,
      );
    // Heuristic: the trade window line names no player, so it applies to the newest trading / in-area
    // trade, else to the only waiting purchase, else to the seller we whisper next.
    case 'trade-accepted':
      return onAccepted(book, at);
    case 'trade-cancelled':
      return transitionNewest(book, at, 'in-area', ['trading']);
    case 'invited':
      return transition(book, at, 'invited', ['new'], (t) => t.id === input.id);
    case 'trade-requested':
      return transition(
        book,
        at,
        'trading',
        ['new', 'invited', 'in-area'],
        (t) => t.id === input.id,
      );
    case 'kicked':
      return transition(
        book,
        at,
        'declined',
        ['new', 'invited', 'in-area', 'trading'],
        (t) => t.id === input.id,
      );
    case 'dismissed':
      return transition(
        book,
        at,
        'dismissed',
        ['new', 'invited', 'in-area', 'trading', 'done', 'declined'],
        (t) => t.id === input.id,
      );
  }
}
