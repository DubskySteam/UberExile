// Overlay widget: open trades, newest on top. Reads the synced store by name (never imports store.ts);
// buttons dispatch requests back to the main window, which sends the command.
import { isOpenTrade } from '@uberexile/domain/whisper-trade';
import { ChevronDown, ChevronRight, Handshake } from 'lucide-react';
import { useState } from 'react';
import {
  STASH_HIGHLIGHT_STORE,
  type StashHighlightState,
  stashToggleFor,
} from '@/core/stash-highlight';
import { dispatch, useSynced } from '@/core/sync';
import { useNow } from '@/shared/lib/use-now';
import { TRADE_STORE, type TradeStoreState } from '../../state';
import { TradeActions } from './TradeActions';
import { TradeCard } from './TradeCard';

/** Cards shown before "+N more". */
const MAX_CARDS = 5;

export function TradePanel() {
  const state = useSynced<TradeStoreState>(TRADE_STORE);
  const highlighted = useSynced<StashHighlightState, string | null>(
    STASH_HIGHLIGHT_STORE,
    (s) => s.target?.tradeId ?? null,
  );
  const [collapsed, setCollapsed] = useState(false);
  const now = useNow(30_000);
  const open = (state?.trades ?? []).filter(isOpenTrade);
  if (!state || open.length === 0) return null;
  const Chevron = collapsed ? ChevronRight : ChevronDown;
  return (
    <div className="flex w-72 flex-col gap-1.5 rounded-lg border border-border bg-bg/85 p-1.5 shadow-lg">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center gap-1.5 px-1 text-xs text-muted hover:text-accent"
        aria-expanded={!collapsed}
      >
        <Chevron className="size-3.5" />
        <Handshake className="size-3.5" />
        <span>Trades</span>
        <span className="ml-auto font-mono text-accent">{open.length}</span>
      </button>
      {!collapsed &&
        open
          .slice(0, MAX_CARDS)
          .map((t) => (
            <TradeCard
              key={t.id}
              trade={t}
              now={now}
              compact
              stashActive={highlighted === t.id}
              onStash={stashToggleFor(t, (s) => dispatch(STASH_HIGHLIGHT_STORE, 'toggle', s))}
              actions={
                <TradeActions
                  compact
                  trade={t}
                  state={state}
                  onRequest={(req) => dispatch(TRADE_STORE, 'request', req)}
                  onDismiss={() =>
                    dispatch(TRADE_STORE, 'input', { type: 'dismissed', id: t.id, at: Date.now() })
                  }
                />
              }
            />
          ))}
      {!collapsed && open.length > MAX_CARDS && (
        <p className="px-1 text-xs text-muted">
          +{open.length - MAX_CARDS} more in the main window
        </p>
      )}
    </div>
  );
}
