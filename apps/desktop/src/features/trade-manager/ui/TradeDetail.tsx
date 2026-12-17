// Open tab, right: the selected trade in full, with big action buttons and one-click replies.
// A click only REQUESTS a send; the main window sends one command per request.
import type { Trade, TradeAction } from '@uberexile/domain/whisper-trade';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { stashTargetOf } from '@/core/stash-highlight';
import { stashHighlight } from '@/core/stash-highlight/main';
import { formatAgo } from '@/shared/lib/time';
import { Button, cn } from '@/shared/ui';
import { currencyTone, formatPrice, nextAction, requestPrice, requestTitle } from '../format';
import type { TradeStoreState } from '../state';
import { tradeStore } from '../store';
import { MiniStash } from './MiniStash';
import { visibleActions } from './widgets/TradeActions';

const LABEL: Record<TradeAction, string> = {
  invite: 'Invite',
  trade: 'Trade',
  kick: 'Kick',
  reply: 'Reply',
  hideout: 'Hideout',
  thanks: 'Thanks',
  leave: 'Leave',
};

interface Props {
  trade: Trade;
  state: TradeStoreState;
  now: number;
}

export function TradeDetail({ trade, state, now }: Props) {
  const stash = stashHighlight.useStore();
  const { request, direction, player } = trade;
  const price = requestPrice(request);
  const target = stashTargetOf(trade);
  const actions = visibleActions(trade, state.thanked);
  const primary = nextAction(trade);
  const busy = state.pending !== null;
  const error = state.error?.tradeId === trade.id ? state.error.message : null;
  const send = (action: TradeAction, replyId?: string) =>
    tradeStore.dispatch('request', { tradeId: trade.id, action, ...(replyId ? { replyId } : {}) });
  const Arrow = direction === 'incoming' ? ArrowDownLeft : ArrowUpRight;

  return (
    <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto rounded-lg border border-border bg-panel p-5">
      <p className="flex items-center gap-2 text-muted text-sm">
        <Arrow className="size-3.5" aria-hidden="true" />
        {direction === 'incoming' ? 'Wants to buy from you' : 'You want to buy'} ·{' '}
        {formatAgo(now - trade.createdAt)} · {request.league}
      </p>
      <p className="mt-1 truncate font-semibold text-2xl">{player}</p>

      <div className="mt-4 flex gap-5 rounded-lg bg-panel-2/60 p-4">
        <div className="min-w-0 flex-1">
          <p className="font-title font-semibold text-lg" title={requestTitle(request)}>
            {requestTitle(request)}
          </p>
          {price ? (
            <p className={cn('mt-3 font-mono text-3xl', currencyTone(price.currency))}>
              {formatPrice(price)}
            </p>
          ) : (
            <p className="mt-3 text-muted">no price in the whisper</p>
          )}
          {request.note && <p className="mt-2 text-muted text-sm italic">“{request.note}”</p>}
        </div>
        {target && (
          <MiniStash
            pos={target}
            game={stash.game}
            quadTabs={stash.quadTabs}
            active={stash.target?.tradeId === trade.id}
            onToggle={() => stashHighlight.dispatch('toggle', target)}
          />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {actions
          .filter((a) => a !== 'reply')
          .map((a) => (
            <Button
              key={a}
              variant={a === primary ? 'primary' : 'ghost'}
              className="h-10 px-4"
              disabled={busy}
              onClick={() => send(a)}
            >
              {LABEL[a]}
            </Button>
          ))}
        <button
          type="button"
          className="ml-auto h-10 rounded-md px-3 text-muted text-sm hover:bg-panel-2 hover:text-text"
          onClick={() =>
            tradeStore.dispatch('input', { type: 'dismissed', id: trade.id, at: Date.now() })
          }
        >
          Dismiss
        </button>
      </div>
      {state.pending?.tradeId === trade.id && <p className="mt-1 text-muted text-xs">sending…</p>}
      {error && <p className="mt-1 text-danger text-xs">{error}</p>}

      {actions.includes('reply') && state.replies.length > 0 && (
        <>
          <p className="mt-5 mb-2 font-semibold text-muted text-xs uppercase tracking-widest">
            Quick reply
          </p>
          <div className="flex flex-wrap gap-1.5">
            {state.replies.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={busy}
                onClick={() => send('reply', r.id)}
                className="h-8 rounded-full border border-border bg-panel-2/60 px-3 text-sm hover:border-accent hover:text-accent disabled:opacity-50"
              >
                {r.label}
              </button>
            ))}
          </div>
        </>
      )}

      {trade.lastWhisper && (
        <p className="mt-auto shrink-0 pt-4">
          <span className="block rounded-md bg-bg px-3 py-2.5 font-mono text-muted text-xs leading-relaxed">
            {trade.lastWhisper}
          </span>
        </p>
      )}
    </section>
  );
}
