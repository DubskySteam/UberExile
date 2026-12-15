import type { Trade } from '@uberexile/domain/whisper-trade';
import { Archive, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatAgo } from '@/shared/lib/time';
import { Badge, cn } from '@/shared/ui';
import {
  currencyTone,
  formatPrice,
  formatStash,
  requestPrice,
  requestTitle,
  STATE_BADGE,
} from '../../format';

export function TradeCard({
  trade,
  now,
  compact,
  actions,
  onStash,
  stashActive,
}: {
  trade: Trade;
  now: number;
  compact?: boolean;
  /** Toggles the overlay stash cell highlight; without it the stash line is plain text. */
  onStash?: () => void;
  stashActive?: boolean;
  /** Button row (TradeActions), rendered at the bottom. */
  actions?: ReactNode;
}) {
  const { request, direction, player, state, createdAt } = trade;
  const price = requestPrice(request);
  const stash = formatStash(request);
  const badge = STATE_BADGE[state];
  const Arrow = direction === 'incoming' ? ArrowDownLeft : ArrowUpRight;
  return (
    <article
      className={cn(
        'animate-fade-in rounded-md border border-border bg-panel',
        compact ? 'px-2.5 py-2 text-xs' : 'px-3 py-2.5 text-sm',
      )}
    >
      <header className="flex items-center gap-1.5 text-muted">
        <Arrow
          className="size-3.5 shrink-0"
          aria-label={direction === 'incoming' ? 'Incoming' : 'Outgoing'}
        />
        <span className="truncate font-medium text-text">{player}</span>
        <span>·</span>
        <span className="shrink-0">{formatAgo(now - createdAt)}</span>
        <span className="ml-auto">
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </span>
      </header>
      <p className="mt-1 truncate font-title font-medium" title={requestTitle(request)}>
        {requestTitle(request)}
      </p>
      <p className="flex items-baseline justify-between gap-2">
        {price ? (
          <span className={cn('font-mono', currencyTone(price.currency))}>
            {formatPrice(price)}
          </span>
        ) : (
          <span className="text-muted">no price</span>
        )}
        <span className="truncate text-muted">{request.league}</span>
      </p>
      {stash && !onStash && (
        <p
          className="mt-0.5 flex items-center gap-1 truncate font-medium text-accent"
          title={stash}
        >
          <Archive className="size-3.5 shrink-0" aria-label="Stash" />
          <span className="truncate">{stash}</span>
        </p>
      )}
      {stash && onStash && (
        <button
          type="button"
          onClick={onStash}
          aria-pressed={stashActive === true}
          title={stashActive ? 'Hide stash highlight' : 'Highlight this cell over the stash'}
          className={cn(
            'mt-0.5 flex w-full items-center gap-1 truncate rounded px-0.5 text-left font-medium text-accent hover:bg-panel-2',
            stashActive && 'bg-accent/20',
          )}
        >
          <Archive className="size-3.5 shrink-0" aria-label="Stash" />
          <span className="truncate">{stash}</span>
        </button>
      )}
      {!compact && request.note && <p className="mt-1 text-muted italic">“{request.note}”</p>}
      {actions}
    </article>
  );
}
