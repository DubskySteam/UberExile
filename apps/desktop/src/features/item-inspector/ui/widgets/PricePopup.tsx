// Overlay widget: result of the last item / price check. Reads the synced store by name (never store.ts).
import type { PricePoint } from '@uberexile/domain/market';
import {
  AlertTriangle,
  Coins,
  GripVertical,
  Hourglass,
  LayoutDashboard,
  Loader2,
  X,
} from 'lucide-react';
import {
  HTTP_STATUS_STORE,
  type HttpStatusState,
  NINJA_LANES,
  TRADE_LANES,
  waitingText,
} from '@/core/net';
import { dispatch, useSynced } from '@/core/sync';
import type { WidgetProps } from '@/core/widgets';
import { Button, cn } from '@/shared/ui';
import { formatChaos, formatDivine } from '../../format';
import { canPrice, INSPECTOR_STORE, type InspectorState } from '../../state';
import { ItemCard } from './ItemCard';
import { ModList, SearchAgain, useModDraft } from './PopupMods';

type Popup = NonNullable<InspectorState['popup']>;

/** Rare / magic: trade price, the mods it searched with (tickable) and "Search again". */
function RareSection({ popup, trade }: { popup: Popup; trade: NonNullable<Popup['trade']> }) {
  const draft = useModDraft(popup.seq, trade.rows);
  const { minChaos, medianChaos } = trade.summary;
  const loading = popup.status === 'loading';
  return (
    <div className="mt-1.5">
      {popup.status === 'priced' && (
        <div className={cn(draft.changed && 'opacity-45')}>
          <p className="font-mono">
            <span className="text-chaos">
              from {minChaos === null ? '–' : formatChaos(minChaos)} c
            </span>
            {medianChaos !== null && (
              <span className="text-xs text-muted"> · median {formatChaos(medianChaos)} c</span>
            )}
          </p>
          <p className="flex justify-between text-[11px] text-muted">
            <span>{popup.league}</span>
            <span>{trade.total} on trade</span>
          </p>
        </div>
      )}
      {draft.changed && (
        <p className="mt-1 text-[11px] text-accent">
          Mods changed. The price is from the last search.
        </p>
      )}
      {trade.rows.length > 0 && (
        <div className="mt-1.5 border-t border-border pt-1.5">
          <ModList rows={trade.rows} draft={draft} />
        </div>
      )}
      <SearchAgain className="mt-1.5" seq={popup.seq} draft={draft} loading={loading} />
    </div>
  );
}

function Sparkline({ points }: { points: PricePoint[] }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.chaos);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const path = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 26}`)
    .join(' ');
  const up = (values.at(-1) ?? 0) >= (values[0] ?? 0);
  return (
    <svg
      viewBox="0 0 100 30"
      className="h-7 w-full"
      preserveAspectRatio="none"
      aria-label="7-day price"
    >
      <polyline
        points={path}
        fill="none"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        className={up ? 'stroke-success' : 'stroke-danger'}
      />
    </svg>
  );
}

export function PricePopup({ startDrag }: WidgetProps) {
  const popup = useSynced<InspectorState, InspectorState['popup']>(INSPECTOR_STORE, (s) => s.popup);
  const drag = useSynced<InspectorState, boolean>(INSPECTOR_STORE, (s) => s.view?.drag ?? true);
  // Mirrored limiter status: explains a long "loading" with the countdown, for the
  // lanes this check uses only (trade for rares, poe.ninja otherwise).
  const lanes = popup?.tradeSearch ? TRADE_LANES : NINJA_LANES;
  const waiting = useSynced<HttpStatusState, string | null>(HTTP_STATUS_STORE, (s) =>
    waitingText(s, lanes),
  );
  if (!popup) return null;
  const { status, title, subtitle, quote, trade, message, league, item, seq, checkId } = popup;
  return (
    <div
      className={cn(
        'animate-pop rounded-lg border border-border bg-bg/90 p-2.5 text-sm shadow-lg',
        item ? 'w-72' : 'w-64',
      )}
    >
      {/* The header moves the popup (setting): the overlay saves the spot on release. */}
      <header
        className={cn('flex items-start gap-2', drag && 'cursor-grab touch-none select-none')}
        onPointerDown={drag ? startDrag : undefined}
      >
        {drag && <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />}
        {item ? (
          // The item card below shows name + base; the header keeps only the close button.
          <span className="flex-1 text-xs text-muted">{item.itemClass ?? 'Item'}</span>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-accent">{title}</p>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
        )}
        <button
          type="button"
          className="rounded p-0.5 text-muted hover:text-danger"
          aria-label="Close (Esc)"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => dispatch(INSPECTOR_STORE, 'close', undefined)}
        >
          <X className="size-3.5" />
        </button>
      </header>

      {item && (
        <div className="mt-1.5">
          <ItemCard item={item} compact />
        </div>
      )}

      {status === 'loading' && (
        <p className="mt-2 flex items-center gap-1.5 text-muted">
          <Loader2 className="size-3.5 animate-spin" />{' '}
          {!item ? 'reading item…' : popup.tradeSearch ? 'searching trade…' : 'checking poe.ninja…'}
        </p>
      )}
      {status === 'loading' && waiting && (
        <p className="mt-1 flex items-center gap-1 text-xs text-accent">
          <Hourglass className="size-3.5" /> {waiting}
        </p>
      )}

      {status === 'priced' && quote && (
        <div className="mt-1.5">
          <p className="font-mono">
            <span className="text-chaos">≈ {formatChaos(quote.chaos)} c</span>
            {quote.divine !== null && (
              <span className="text-divine"> · {formatDivine(quote.divine)} div</span>
            )}
            {quote.quantity > 1 && (
              <span className="text-xs text-muted">
                {' '}
                ×{quote.quantity} = {formatChaos(quote.chaos * quote.quantity)} c
              </span>
            )}
          </p>
          <Sparkline points={quote.points} />
          <p className="flex justify-between text-[11px] text-muted">
            <span>{league}</span>
            {quote.listings !== null && <span>{Math.round(quote.listings)} listed</span>}
          </p>
          {quote.confidence === 'low' && (
            <p className="mt-1 flex items-center gap-1 text-xs text-danger">
              <AlertTriangle className="size-3.5" /> Low confidence
            </p>
          )}
        </div>
      )}

      {trade && <RareSection popup={popup} trade={trade} />}

      {(status === 'unpriced' || status === 'error') && (
        <p className={cn('mt-1.5 text-xs', status === 'error' ? 'text-danger' : 'text-muted')}>
          {message}
        </p>
      )}

      {canPrice(popup) && (
        <Button
          className="mt-2 w-full justify-center py-1 text-xs"
          // Main window runs the lookup; one HTTP request per click, no game input.
          onClick={() => dispatch(INSPECTOR_STORE, 'requestPrice', seq)}
        >
          <Coins className="size-3.5" /> Check price
        </Button>
      )}

      {checkId && (
        <Button
          className="mt-1.5 w-full justify-center py-1 text-xs"
          // Main window selects this check on the Item Inspector page and comes to the front.
          onClick={() => dispatch(INSPECTOR_STORE, 'requestDashboard', seq)}
        >
          <LayoutDashboard className="size-3.5" /> {trade ? 'Refine on page' : 'Open dashboard'}
        </Button>
      )}
    </div>
  );
}
