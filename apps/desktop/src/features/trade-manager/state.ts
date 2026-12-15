// Overlay-safe: the synced trade-manager state + pure reducers. The main window hosts the store
// (store.ts); the overlay panel mirrors it by name.
import {
  EMPTY_TRADE_BOOK,
  reduceTrades,
  type TradeAction,
  type TradeBook,
  type TradeInput,
} from '@uberexile/domain/whisper-trade';
import type { TradeFilter } from './format';

/** Synced store name. */
export const TRADE_STORE = 'trade-manager';

export interface ReplyOption {
  id: string;
  label: string;
}

/** One button click waiting for the main window to send its single command. */
export interface PendingSend {
  /** Increments per request so the runner handles each click exactly once. */
  seq: number;
  tradeId: string;
  action: TradeAction;
  /** Reply template id for `reply`. */
  replyId?: string;
}

export interface TradeStoreState extends TradeBook {
  pending: PendingSend | null;
  seq: number;
  /** Outgoing trades whose thanks whisper was sent (the button then shows "Leave"). */
  thanked: string[];
  error: { tradeId: string; message: string } | null;
  /** Reply menu labels, mirrored from settings so the overlay can show them. */
  replies: ReplyOption[];
  /** Most trade cards the overlay panel shows, mirrored from settings. */
  overlayTrades: number;
  /** Which directions the overlay panel shows, mirrored from settings. */
  overlayFilter: TradeFilter;
}

/** The overlay panel's settings, pushed together from the main window. */
export interface OverlayPrefs {
  trades: number;
  filter: TradeFilter;
}

/** "Trades shown in the overlay": range and default of the setting. */
export const OVERLAY_TRADES = { min: 1, max: 10, default: 5 } as const;

/** The cards the overlay panel shows (newest first) and how many more wait in the main window. */
export function panelCards<T>(open: readonly T[], limit: number): { shown: T[]; more: number } {
  const n = Math.min(Math.max(Math.round(limit), OVERLAY_TRADES.min), OVERLAY_TRADES.max);
  return { shown: open.slice(0, n), more: Math.max(open.length - n, 0) };
}

export const INITIAL_TRADE_STATE: TradeStoreState = {
  ...EMPTY_TRADE_BOOK,
  pending: null,
  seq: 0,
  thanked: [],
  error: null,
  replies: [],
  overlayTrades: OVERLAY_TRADES.default,
  overlayFilter: 'all',
};

export type SendRequest = Omit<PendingSend, 'seq'>;
export interface SendResult {
  seq: number;
  /** Lifecycle step to record on success (from `inputAfterSend`). */
  input?: TradeInput | null;
  /** Set when the send failed. */
  error?: string;
}

function applyInput(s: TradeStoreState, input: TradeInput): TradeStoreState {
  const next = reduceTrades(s, input);
  if (next === s) return s;
  // `acceptedAt` may be cleared, so it is not kept from `s`.
  const { acceptedAt: _, ...rest } = s;
  return { ...rest, ...next };
}

export const tradeReducers = {
  /** Log events and local-only clicks (✕) go straight through the domain reducer. */
  input: applyInput,
  /** A click. Ignored while another send is in flight: no queue, so never a command sequence. */
  request(s: TradeStoreState, req: SendRequest): TradeStoreState {
    if (s.pending) return s;
    const seq = s.seq + 1;
    return { ...s, seq, pending: { ...req, seq }, error: null };
  },
  /** The runner's answer for the pending click. */
  settle(s: TradeStoreState, res: SendResult): TradeStoreState {
    const { pending } = s;
    if (!pending || pending.seq !== res.seq) return s;
    const cleared: TradeStoreState = { ...s, pending: null };
    if (res.error) return { ...cleared, error: { tradeId: pending.tradeId, message: res.error } };
    const withInput = res.input ? applyInput(cleared, res.input) : cleared;
    if (pending.action === 'thanks' && !withInput.thanked.includes(pending.tradeId)) {
      const live = new Set(withInput.trades.map((t) => t.id));
      return {
        ...withInput,
        thanked: [...withInput.thanked.filter((id) => live.has(id)), pending.tradeId],
      };
    }
    return withInput;
  },
  setReplies: (s: TradeStoreState, replies: ReplyOption[]): TradeStoreState => ({ ...s, replies }),
  setOverlay: (s: TradeStoreState, { trades, filter }: OverlayPrefs): TradeStoreState =>
    s.overlayTrades === trades && s.overlayFilter === filter
      ? s
      : { ...s, overlayTrades: trades, overlayFilter: filter },
};
