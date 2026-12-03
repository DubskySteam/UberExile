// Overlay widget, minimal style (setting `popupStyle`): the name, one price line and the
// tickable mods in short trade wording. Same draft and requests as the full popup; ticking only
// dims the price, "Search again" (shown after a change) searches once per click.
import { Coins, GripVertical, LayoutDashboard, Loader2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { dispatch } from '@/core/sync';
import type { WidgetProps } from '@/core/widgets';
import { Checkbox, cn } from '@/shared/ui';
import { changePercent, formatChaos } from '../../format';
import { displayOrder, shortStat, tierFor } from '../../popup-mods';
import { canPrice, INSPECTOR_STORE, type InspectorState, type PopupView } from '../../state';
import { RARITY_TEXT } from './ItemCard';
import { type ModDraft, modTag, SearchAgain } from './PopupMods';

type Popup = NonNullable<InspectorState['popup']>;

const MONO = 'font-mono text-text';
const ICON_BUTTON = 'rounded p-0.5 text-muted hover:text-text';

/** The price line's right side: how many listings back it. */
const listed = (n: number) => (
  <span>
    <span className={MONO}>{Math.round(n).toLocaleString('en-US')}</span> listed
  </span>
);

function PriceLine({
  popup,
  draft,
  waiting,
}: {
  popup: Popup;
  draft: ModDraft;
  waiting: string | null;
}) {
  const { status, trade, quote, message } = popup;
  const box = (children: ReactNode, opts: { stale?: boolean; title?: string } = {}) => (
    <div
      title={opts.title}
      className="mx-1.5 flex items-baseline gap-2 rounded-md bg-panel-2 px-2 py-1.5 text-[11px] text-muted"
    >
      {children}
    </div>
  );
  if (status === 'loading' && !(trade && trade.listings.length > 0))
    return box(
      <span className="flex items-center gap-1.5">
        <Loader2 className="size-3.5 animate-spin" /> {waiting ?? 'Checking the price…'}
      </span>,
    );
  if (trade && (status === 'priced' || status === 'loading')) {
    const { minChaos, medianChaos } = trade.summary;
    const stale = status === 'loading' || draft.changed;
    return box(
      <>
        <span className={cn('flex items-baseline gap-2', stale && 'opacity-45')}>
          <span className="font-mono text-xl font-semibold text-chaos">
            {minChaos === null ? '–' : `${formatChaos(minChaos)} c`}
          </span>
          {medianChaos !== null && (
            <span>
              med <span className={MONO}>{formatChaos(medianChaos)}</span>
            </span>
          )}
        </span>
        <span className="flex-1" />
        {status === 'loading' ? (
          <Loader2 className="size-3.5 animate-spin self-center" />
        ) : draft.changed ? (
          <span className="text-accent-strong">mods changed</span>
        ) : (
          listed(trade.total)
        )}
      </>,
      { title: 'Cheapest of the first listings, their median, and how many items match' },
    );
  }
  if (trade && status === 'unpriced' && trade.total === 0)
    return box(
      <>
        {listed(0)}
        <span className="flex-1" />
        <span className="text-accent-strong">
          {draft.changed ? 'search again' : 'untick a mod'}
        </span>
      </>,
    );
  if (quote && status === 'priced') {
    const change = changePercent(quote.points);
    return box(
      <>
        <span className="font-mono text-xl font-semibold text-chaos">
          {formatChaos(quote.chaos)} c
        </span>
        {change !== null && (
          <span className={cn('font-mono', change >= 0 ? 'text-success' : 'text-danger')}>
            {change >= 0 ? '+' : '−'}
            {Math.abs(change).toFixed(Math.abs(change) < 10 ? 1 : 0)}% 7d
          </span>
        )}
        <span className="flex-1" />
        {quote.listings !== null && listed(quote.listings)}
      </>,
      { title: quote.quantity > 1 ? `Price each; ×${quote.quantity} in this stack` : undefined },
    );
  }
  if ((status === 'unpriced' || status === 'error') && message)
    return (
      <p className={cn('px-2.5 text-xs', status === 'error' ? 'text-danger' : 'text-muted')}>
        {message}
      </p>
    );
  return null;
}

function Mods({ popup, draft }: { popup: Popup; draft: ModDraft }) {
  const rows = popup.trade?.rows ?? [];
  if (rows.length === 0) return null;
  return (
    <ul className="flex flex-col px-1 pt-1.5">
      {displayOrder(rows).map((i) => {
        const r = rows[i];
        if (!r) return null;
        const on = draft.enabled[i] ?? false;
        const tag = modTag(r.source, tierFor(popup.item, r));
        return (
          <li key={`${r.statId}:${r.text}`} title={tag ? `${r.text} (${tag})` : r.text}>
            <Checkbox
              size="sm"
              checked={on}
              onChange={() => draft.toggle(i)}
              className={cn(
                'w-full rounded px-1.5 py-1 text-xs hover:bg-panel-2',
                !on && 'opacity-45',
              )}
              label={
                <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                  <span
                    className={cn(
                      'truncate',
                      r.source === 'crafted'
                        ? 'text-mod-crafted'
                        : r.source === 'implicit'
                          ? 'text-muted'
                          : 'text-mod',
                    )}
                  >
                    {shortStat(r)}
                  </span>
                  {r.min !== null && (
                    <span className="shrink-0 font-mono text-[10px] text-muted">{r.min}+</span>
                  )}
                </span>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

export function MinimalPopup({
  popup,
  draft,
  view,
  waiting,
  startDrag,
}: { popup: Popup; draft: ModDraft; view: PopupView; waiting: string | null } & WidgetProps) {
  const { item, seq } = popup;
  const color = item?.rarity ? RARITY_TEXT[item.rarity] : 'text-accent';
  const name = item ? (item.name ?? item.baseType) : popup.title;
  return (
    <section
      aria-label="Price check"
      className="w-[236px] animate-pop overflow-hidden rounded-lg border border-border bg-bg/95 pb-1.5 text-sm shadow-xl"
    >
      <header
        className={cn(
          'flex items-center gap-1.5 py-1 pr-1 pl-2',
          view.drag && 'cursor-grab touch-none select-none',
        )}
        onPointerDown={view.drag ? startDrag : undefined}
      >
        {view.drag && <GripVertical className="size-3 shrink-0 text-muted" aria-hidden />}
        <span className={cn('min-w-0 flex-1 truncate text-xs font-semibold', color)} title={name}>
          {name}
        </span>
        {popup.checkId && (
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label="Open on page"
            title="Open on the Item Inspector page"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => dispatch(INSPECTOR_STORE, 'requestDashboard', seq)}
          >
            <LayoutDashboard className="size-3" />
          </button>
        )}
        <button
          type="button"
          className={cn(ICON_BUTTON, 'hover:text-danger')}
          aria-label="Close (Esc)"
          title="Close (Esc)"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => dispatch(INSPECTOR_STORE, 'close', undefined)}
        >
          <X className="size-3" />
        </button>
      </header>
      <PriceLine popup={popup} draft={draft} waiting={waiting} />
      <Mods popup={popup} draft={draft} />
      {canPrice(popup) && (
        <div className="px-1.5 pt-1">
          <button
            type="button"
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-accent px-2 py-1 text-xs font-semibold text-bg hover:bg-accent-strong"
            onClick={() => dispatch(INSPECTOR_STORE, 'requestPrice', seq)}
          >
            <Coins className="size-3.5" /> Check price
            {view.priceKey && (
              <kbd className="font-mono text-[10px] opacity-70">{view.priceKey}</kbd>
            )}
          </button>
        </div>
      )}
      {popup.trade && (
        <SearchAgain
          className="px-1.5 pt-1"
          seq={seq}
          draft={draft}
          loading={popup.status === 'loading'}
        />
      )}
    </section>
  );
}
