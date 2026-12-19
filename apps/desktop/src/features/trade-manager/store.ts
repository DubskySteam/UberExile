// Synced trade list: the main window owns it, the overlay panel mirrors it by name.
// Main window only: importing this registers the store.
import type { GameId } from '@uberexile/domain';
import { isOpenTrade, logEventToTradeInput } from '@uberexile/domain/whisper-trade';
import { registerLeagueData } from '@/core/data/main';
import { publishExportData } from '@/core/export/main';
import type { FeatureContext } from '@/core/feature';
import { isStaleHighlight } from '@/core/stash-highlight';
import { stashHighlight } from '@/core/stash-highlight/main';
import { createSyncedStore } from '@/core/sync';
import { type LedgerStore, ledgerLeagueData, recordLedger, tradeLedger } from './ledger-store';
import { type Attention, notifyNewTrades, notifyTradeMoments } from './notify';
import { type SenderDeps, startTradeSender } from './sender';
import type { TradeSettings } from './settings';
import { INITIAL_TRADE_STATE, TRADE_STORE, type TradeStoreState, tradeReducers } from './state';

export const tradeStore = createSyncedStore<TradeStoreState, typeof tradeReducers>(
  TRADE_STORE,
  INITIAL_TRADE_STATE,
  tradeReducers,
);

/** Sidebar pill: trades still open (not done, declined or dismissed). */
export const useOpenTradeCount = (): number =>
  tradeStore.useStore((s) => s.trades.filter(isOpenTrade).length);

export interface TradeDeps extends Omit<SenderDeps, 'ownName'> {
  /** The character name setting for `game` ('' = not set), for "Leave" (`/kick <own name>`). */
  ownName(game: GameId): string;
  /** Calls `listener` with the new feature settings after each change. Returns a disposer. */
  subscribeSettings(listener: (s: TradeSettings) => void): () => void;
  attention: Attention;
}

const TRADE_LOG_EVENTS = [
  'whisper.received',
  'whisper.sent',
  'area.player-joined',
  'area.player-left',
  'trade.accepted',
  'trade.cancelled',
] as const;

/** Feeds log events, reply labels, the send runner and the ledger. Returns a disposer. */
export function activateTrades(
  ctx: FeatureContext,
  deps: TradeDeps,
  ledger: LedgerStore = tradeLedger,
): () => void {
  const offs = TRADE_LOG_EVENTS.map((type) =>
    ctx.onLogEvent(type, ({ event }) => {
      const input = logEventToTradeInput(event, deps.now(), ctx.getGame());
      // Purchases off: our trade whispers start no trade; other whispers still update open ones.
      const purchase = input?.type === 'whisper' && input.direction === 'outgoing' && input.request;
      if (purchase && !deps.settings().trackPurchases) return;
      if (input) tradeStore.dispatch('input', input);
    }),
  );
  const pushReplies = (replies: { id: string; label: string }[]) =>
    tradeStore.dispatch(
      'setReplies',
      replies.map(({ id, label }) => ({ id, label })),
    );
  // Settings the overlay panel shows: reply labels, how many cards fit and which directions.
  const pushSettings = (s: TradeSettings) => {
    pushReplies(s.replies);
    tradeStore.dispatch('setOverlay', { trades: s.overlayTrades, filter: s.overlayFilter });
  };
  pushSettings(deps.settings());
  offs.push(deps.subscribeSettings(pushSettings));
  offs.push(startTradeSender(tradeStore, { ...deps, ownName: () => deps.ownName(ctx.getGame()) }));
  offs.push(recordLedger(tradeStore, ledger, ctx.getGame));
  offs.push(publishExportData('trades', ledger));
  offs.push(registerLeagueData(ledgerLeagueData(ledger)));
  // A closed trade drops its stash highlight.
  offs.push(
    tradeStore.useStore.subscribe((s) => {
      const id = stashHighlight.getState().target?.tradeId;
      if (id && isStaleHighlight(s.trades, id, isOpenTrade)) {
        stashHighlight.dispatch('clear', id);
      }
    }),
  );
  offs.push(
    tradeStore.useStore.subscribe((s, prev) => {
      const settings = deps.settings();
      notifyNewTrades(prev.trades, s.trades, settings, deps.attention);
      notifyTradeMoments(prev.trades, s.trades, settings, deps.attention);
    }),
  );
  return () => {
    for (const off of offs) off();
  };
}
