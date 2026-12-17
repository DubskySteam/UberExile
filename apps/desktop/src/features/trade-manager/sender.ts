// Main window: sends the ONE chat command of each pending click (ToS: one server action per
// click). Runs only when a click put a new `pending` into the store; never on its own. Overlay
// clicks reach it through the synced store, so the overlay never sends input itself.
import type { ChatCommand } from '@uberexile/domain/chat';
import { buildTradeCommand, fillTemplate, inputAfterSend } from '@uberexile/domain/whisper-trade';
import { errorMessage } from '@/core/ipc';
import type { SyncedStore } from '@/core/sync';
import type { TradeSettings } from './settings';
import type { PendingSend, TradeStoreState, tradeReducers } from './state';

type TradeSyncedStore = SyncedStore<TradeStoreState, typeof tradeReducers>;

export interface SenderDeps {
  settings(): TradeSettings;
  /** The character name for the running game ('' = not set), for "Leave" (`/kick <own name>`). */
  ownName(): string;
  now(): number;
  sendChat(cmd: ChatCommand): Promise<void>;
}

function commandFor(
  state: TradeStoreState,
  p: PendingSend,
  settings: TradeSettings,
  ownName: string,
): ChatCommand {
  const trade = state.trades.find((t) => t.id === p.tradeId);
  if (!trade) throw new Error('trade no longer exists');
  if (p.action === 'reply') {
    const reply = settings.replies.find((r) => r.id === p.replyId);
    if (!reply) throw new Error('reply template not found');
    return buildTradeCommand(trade, 'reply', { text: fillTemplate(reply.text, trade) });
  }
  if (p.action === 'thanks') {
    return buildTradeCommand(trade, 'thanks', {
      text: fillTemplate(settings.thanksTemplate, trade),
    });
  }
  return buildTradeCommand(trade, p.action, { ownName: ownName.trim() });
}

async function run(store: TradeSyncedStore, p: PendingSend, deps: SenderDeps): Promise<void> {
  const state = store.getState();
  try {
    await deps.sendChat(commandFor(state, p, deps.settings(), deps.ownName()));
    const trade = state.trades.find((t) => t.id === p.tradeId);
    const input = trade ? inputAfterSend(trade, p.action, deps.now()) : null;
    store.dispatch('settle', { seq: p.seq, input });
  } catch (e) {
    console.error('trade-manager: send failed', e);
    store.dispatch('settle', { seq: p.seq, error: errorMessage(e) });
  }
}

/** A send that hasn't answered by then frees the buttons (never resends). */
export const SEND_TIMEOUT_MS = 15_000;

/** One sender per store: a second start (HMR, re-activate) replaces the first, so a click never sends twice. */
const running = new WeakMap<TradeSyncedStore, () => void>();

/** Subscribes to new pending clicks. Returns a disposer. */
export function startTradeSender(store: TradeSyncedStore, deps: SenderDeps): () => void {
  running.get(store)?.();
  let handled = store.getState().pending?.seq ?? 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const unsubscribe = store.useStore.subscribe((s) => {
    const p = s.pending;
    if (!p || p.seq <= handled) return;
    handled = p.seq;
    const timer = setTimeout(() => {
      timers.delete(timer);
      store.dispatch('settle', { seq: p.seq, error: 'no answer from the game; try again' });
    }, SEND_TIMEOUT_MS);
    timers.add(timer);
    void run(store, p, deps).finally(() => {
      clearTimeout(timer);
      timers.delete(timer);
    });
  });
  const stop = () => {
    unsubscribe();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    if (running.get(store) === stop) running.delete(store);
  };
  running.set(store, stop);
  return stop;
}
