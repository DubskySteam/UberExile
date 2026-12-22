// Open tab, right: the picked trade as the answer card (who, the item and price, the whisper, the
// buttons and replies, one insight from the history), and where the item is in the stash below.
// A click only REQUESTS a send; the main window sends one command per request.
import type { Trade, TradeAction } from '@uberexile/domain/whisper-trade';
import { X } from 'lucide-react';
import { stashTargetOf } from '@/core/stash-highlight';
import { stashHighlight } from '@/core/stash-highlight/main';
import { formatClock } from '@/shared/lib/time';
import { AnswerCard, Button, Card, CardTitle, cn, Insight } from '@/shared/ui';
import {
  currencyTone,
  formatStash,
  nextAction,
  requestPrice,
  requestTitle,
  shortCurrency,
} from '../format';
import { tradeStatus } from '../open-tab';
import type { TradeStoreState } from '../state';
import { tradeStore } from '../store';
import { StashCard } from './StashCard';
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

const big = 'h-[34px] justify-center rounded-[7px] px-3.5 text-[13px] font-semibold';

interface Props {
  trade: Trade;
  state: TradeStoreState;
  now: number;
  inHideout: boolean;
  insight: string;
}

export function TradeDetail({ trade, state, now, inHideout, insight }: Props) {
  const stash = stashHighlight.useStore();
  const { request, direction, player } = trade;
  const selling = direction === 'incoming';
  const price = requestPrice(request);
  const target = stashTargetOf(trade);
  const actions = visibleActions(trade, state.thanked);
  const primary = nextAction(trade);
  const busy = state.pending !== null;
  const error = state.error?.tradeId === trade.id ? state.error.message : null;
  const status = tradeStatus(trade, inHideout);
  const where = formatStash(request);
  const send = (action: TradeAction, replyId?: string) =>
    tradeStore.dispatch('request', { tradeId: trade.id, action, ...(replyId ? { replyId } : {}) });

  return (
    <>
      <AnswerCard aria-label="The picked trade" className="flex flex-col gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <CardTitle as="div" className="shrink-0">
            {selling ? 'Selling to' : 'Buying from'}
          </CardTitle>
          <b className="truncate font-semibold">{player}</b>
          <span
            className={cn(
              'flex shrink-0 items-center gap-1.5 text-xs',
              status.here ? 'text-success' : 'text-muted',
            )}
          >
            <span className="size-2 rounded-full bg-current" aria-hidden="true" />
            {status.text}
          </span>
          <span className="ml-auto shrink-0 text-xs text-muted">
            whispered {formatClock(now - trade.createdAt)} ago · {request.league}
          </span>
          <button
            type="button"
            title="Dismiss"
            aria-label="Dismiss"
            className="-mr-1.5 shrink-0 rounded-md p-1 text-muted hover:bg-panel-2 hover:text-text"
            onClick={() =>
              tradeStore.dispatch('input', { type: 'dismissed', id: trade.id, at: Date.now() })
            }
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-end gap-5">
          <div className="min-w-0 flex-1">
            <p
              className="truncate font-title text-[28px] leading-[1.15] font-semibold"
              title={requestTitle(request)}
            >
              {requestTitle(request)}
            </p>
            {where && <p className="truncate text-[13px] text-muted">{where}</p>}
            {request.note && (
              <p className="truncate text-[13px] text-muted italic">“{request.note}”</p>
            )}
          </div>
          {price ? (
            <p className={cn('flex shrink-0 items-baseline gap-2', currencyTone(price.currency))}>
              <span className="font-mono text-[44px] leading-none font-bold">{price.amount}</span>
              <span className="text-[15px] font-semibold">{shortCurrency(price.currency)}</span>
            </p>
          ) : (
            <p className="shrink-0 text-sm text-muted">no price in the whisper</p>
          )}
        </div>

        {trade.lastWhisper && (
          <p className="line-clamp-3 rounded-lg border border-border/70 bg-bg px-3 py-[9px] font-mono text-xs leading-normal text-text/85">
            {trade.lastWhisper}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {actions
            .filter((a) => a !== 'reply')
            .map((a) => (
              <Button
                key={a}
                variant={a === primary ? 'primary' : 'ghost'}
                className={cn(big, a === primary ? 'min-w-[110px]' : 'min-w-[90px]')}
                disabled={busy}
                onClick={() => send(a)}
              >
                {LABEL[a]}
              </Button>
            ))}
          {actions.includes('reply') && state.replies.length > 0 && (
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {state.replies.map((r) => (
                <Button
                  key={r.id}
                  disabled={busy}
                  onClick={() => send('reply', r.id)}
                  className="h-7 rounded-[7px] px-2.5 text-xs font-semibold"
                >
                  {r.label}
                </Button>
              ))}
            </div>
          )}
        </div>
        {state.pending?.tradeId === trade.id && <p className="text-xs text-muted">sending…</p>}
        {error && <p className="text-xs text-danger">{error}</p>}

        <Insight>{insight}</Insight>
      </AnswerCard>

      {target ? (
        <StashCard
          pos={target}
          item={requestTitle(request)}
          game={stash.game}
          quadTabs={stash.quadTabs}
          active={stash.target?.tradeId === trade.id}
          mine={selling}
          onToggle={() => stashHighlight.dispatch('toggle', target)}
        />
      ) : (
        <Card className="flex min-h-0 flex-1 flex-col">
          <CardTitle as="h3" className="mb-2">
            Where it is
          </CardTitle>
          <p className="text-sm text-muted">This whisper names no stash cell.</p>
        </Card>
      )}
    </>
  );
}
