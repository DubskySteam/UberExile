// Card buttons. A click only REQUESTS a send; the main window sends one command per request.
import { TRADE_ACTIONS, type Trade, type TradeAction } from '@uberexile/domain/whisper-trade';
import { ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/shared/ui';
import type { SendRequest, TradeStoreState } from '../../state';

const LABEL: Record<TradeAction, string> = {
  invite: 'Invite',
  trade: 'Trade',
  kick: 'Kick',
  reply: 'Reply',
  hideout: 'Hideout',
  thanks: 'Thanks',
  leave: 'Leave',
};

export interface TradeActionsProps {
  trade: Trade;
  state: Pick<TradeStoreState, 'pending' | 'thanked' | 'replies' | 'error'>;
  onRequest(req: SendRequest): void;
  onDismiss(): void;
  compact?: boolean;
}

/** Buttons shown for a trade: "Thanks" turns into "Leave" once the thanks whisper went out. */
export function visibleActions(trade: Trade, thanked: readonly string[]): TradeAction[] {
  const done = thanked.includes(trade.id);
  return TRADE_ACTIONS[trade.direction].filter((a) =>
    a === 'thanks' ? !done : a === 'leave' ? done : true,
  );
}

export function TradeActions({ trade, state, onRequest, onDismiss, compact }: TradeActionsProps) {
  const [replyOpen, setReplyOpen] = useState(false);
  const busy = state.pending !== null;
  const sendingHere = state.pending?.tradeId === trade.id;
  const btn = cn(
    'rounded border border-border bg-panel-2 px-2 py-0.5 hover:border-accent hover:text-accent disabled:opacity-50 disabled:hover:border-border disabled:hover:text-text',
    compact ? 'text-[11px]' : 'text-xs',
  );
  const request = (action: TradeAction, replyId?: string) => () => {
    setReplyOpen(false);
    onRequest({ tradeId: trade.id, action, ...(replyId ? { replyId } : {}) });
  };
  const error = state.error?.tradeId === trade.id ? state.error.message : null;
  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1">
        {visibleActions(trade, state.thanked).map((action) =>
          action === 'reply' ? (
            <button
              key={action}
              type="button"
              className={cn(btn, 'inline-flex items-center gap-0.5')}
              disabled={busy || state.replies.length === 0}
              aria-expanded={replyOpen}
              onClick={() => setReplyOpen((o) => !o)}
            >
              {LABEL.reply}
              <ChevronDown className="size-3" />
            </button>
          ) : (
            <button
              key={action}
              type="button"
              className={btn}
              disabled={busy}
              onClick={request(action)}
            >
              {LABEL[action]}
            </button>
          ),
        )}
        <button
          type="button"
          className="ml-auto rounded p-0.5 text-muted hover:text-danger"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          <X className="size-3.5" />
        </button>
      </div>
      {replyOpen && !busy && (
        <div className="flex flex-wrap gap-1">
          {state.replies.map((r) => (
            <button
              key={r.id}
              type="button"
              className={btn}
              disabled={busy}
              onClick={request('reply', r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
      {sendingHere && <p className="text-[11px] text-muted">sending…</p>}
      {error && <p className="text-[11px] text-danger">{error}</p>}
    </div>
  );
}
