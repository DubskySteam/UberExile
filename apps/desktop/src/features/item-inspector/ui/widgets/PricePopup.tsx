// Overlay widget: result of the last item / price check, price first. Reads the synced store by
// name (never store.ts). Every server action (price, search again, open link) runs in the main
// window, once per click.
import {
  Coins,
  ExternalLink,
  GripVertical,
  Hourglass,
  LayoutDashboard,
  Loader2,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  HTTP_STATUS_STORE,
  type HttpStatusState,
  NINJA_LANES,
  TRADE_LANES,
  waitingText,
} from '@/core/net';
import { dispatch, useSynced } from '@/core/sync';
import type { WidgetProps } from '@/core/widgets';
import { cn } from '@/shared/ui';
import { canPrice, INSPECTOR_STORE, type InspectorState, type PopupView } from '../../state';
import { MinimalPopup } from './MinimalPopup';
import { ItemSection } from './PopupItem';
import { type ModDraft, SearchAgain, useModDraft } from './PopupMods';
import { NinjaPrice, TradePrice } from './PopupPrice';

type Popup = NonNullable<InspectorState['popup']>;

const NO_ROWS: never[] = [];
/** Until the first snapshot arrives. */
const DEFAULT_VIEW: PopupView = { drag: true, priceKey: null, style: 'full' };
const CAPTION = 'text-[10px] uppercase tracking-[0.08em] text-muted';
const SECONDARY =
  'flex items-center justify-center gap-1.5 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs text-text hover:bg-panel-2';

function Header({
  popup,
  drag,
  startDrag,
}: { popup: Popup } & Pick<WidgetProps, 'startDrag'> & { drag: boolean }) {
  const { item } = popup;
  const label = item
    ? [item.itemClass ?? 'Item', item.rarity, popup.league].filter(Boolean).join(' · ')
    : null;
  return (
    // The header moves the popup (setting): the overlay saves the spot on release.
    <header
      className={cn(
        'flex items-center gap-2 border-b border-border px-2.5 py-1.5',
        drag && 'cursor-grab touch-none select-none',
      )}
      onPointerDown={drag ? startDrag : undefined}
    >
      {drag && <GripVertical className="size-3.5 shrink-0 text-muted" aria-hidden />}
      {label ? (
        <span className={cn(CAPTION, 'min-w-0 flex-1 truncate text-[11px]')} title={label}>
          {label}
        </span>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-accent">{popup.title}</p>
          {popup.subtitle && <p className="truncate text-xs text-muted">{popup.subtitle}</p>}
        </div>
      )}
      <button
        type="button"
        className="rounded p-0.5 text-muted hover:text-danger"
        aria-label="Close (Esc)"
        title="Close (Esc)"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => dispatch(INSPECTOR_STORE, 'close', undefined)}
      >
        <X className="size-3.5" />
      </button>
    </header>
  );
}

/** The price block, or what stands in for it (loading, why there is no price). */
function Body({
  popup,
  draft,
  waiting,
}: {
  popup: Popup;
  draft: ModDraft;
  waiting: string | null;
}) {
  const { status, trade, quote, item, message } = popup;
  const loading = status === 'loading';
  const spinner = (
    <p className="flex items-center gap-1.5 text-[11px] text-muted">
      <Loader2 className="size-3.5 animate-spin" />
      {!item ? 'Reading the item…' : popup.tradeSearch ? 'Searching trade…' : 'Checking poe.ninja…'}
    </p>
  );
  const parts: ReactNode[] = [];
  // A search again keeps the last result in view (dimmed) while it runs.
  if (trade && (status === 'priced' || (loading && trade.listings.length > 0)))
    parts.push(
      <TradePrice
        key="trade"
        trade={trade}
        stale={loading || draft.changed}
        note={
          loading ? (
            spinner
          ) : draft.changed ? (
            <p className="text-[11px] text-accent-strong">
              Mods changed · price from the last search
            </p>
          ) : undefined
        }
      />,
    );
  else if (loading) parts.push(<div key="loading">{spinner}</div>);
  if (loading && waiting)
    parts.push(
      <p key="waiting" className="flex items-center gap-1 text-xs text-accent">
        <Hourglass className="size-3.5" /> {waiting}
      </p>,
    );
  if (quote && status === 'priced') parts.push(<NinjaPrice key="quote" quote={quote} />);
  if ((status === 'unpriced' || status === 'error') && message)
    parts.push(
      <p key="message" className={cn('text-xs', status === 'error' ? 'text-danger' : 'text-muted')}>
        {message}
      </p>,
    );
  if (parts.length === 0) return null;
  return <div className="flex flex-col gap-2 px-3.5 py-3">{parts}</div>;
}

function Footer({ popup, draft, view }: { popup: Popup; draft: ModDraft; view: PopupView }) {
  const { seq, trade, quote, checkId } = popup;
  if (trade && draft.changed)
    return (
      <footer className="border-t border-border px-2.5 py-2">
        <SearchAgain seq={seq} draft={draft} loading={popup.status === 'loading'} />
      </footer>
    );
  const link = trade?.tradeUrl || popup.tradeUrl ? 'Trade' : quote?.ninjaUrl ? 'poe.ninja' : null;
  const price = canPrice(popup);
  if (!price && !checkId && !link) return null;
  return (
    <footer className="flex gap-1.5 border-t border-border px-2.5 py-2">
      {price && (
        <button
          type="button"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-2 py-1.5 text-xs font-semibold text-bg hover:bg-accent-strong"
          // Main window runs the lookup; one HTTP request per click, no game input.
          onClick={() => dispatch(INSPECTOR_STORE, 'requestPrice', seq)}
        >
          <Coins className="size-3.5" /> Check price
          {view.priceKey && <kbd className="font-mono text-[10px] opacity-70">{view.priceKey}</kbd>}
        </button>
      )}
      {checkId && (
        <button
          type="button"
          className={cn(SECONDARY, !price && 'flex-1 border-accent/40 text-accent-strong')}
          aria-label="Open on page"
          title="Open on the Item Inspector page"
          // Main window selects this check on the Item Inspector page and comes to the front.
          onClick={() => dispatch(INSPECTOR_STORE, 'requestDashboard', seq)}
        >
          <LayoutDashboard className="size-3.5" /> {!price && 'Open on page'}
        </button>
      )}
      {link && (
        <button
          type="button"
          className={SECONDARY}
          title={link === 'Trade' ? 'Open this search on the trade site' : 'Open on poe.ninja'}
          onClick={() => dispatch(INSPECTOR_STORE, 'requestLink', seq)}
        >
          {link} <ExternalLink className="size-3" />
        </button>
      )}
    </footer>
  );
}

export function PricePopup({ startDrag }: WidgetProps) {
  const popup = useSynced<InspectorState, InspectorState['popup']>(INSPECTOR_STORE, (s) => s.popup);
  const view = useSynced<InspectorState, PopupView>(INSPECTOR_STORE, (s) => s.view) ?? DEFAULT_VIEW;
  // Mirrored limiter status: explains a long "loading" with the countdown, for the
  // lanes this check uses only (trade for rares, poe.ninja otherwise).
  const lanes = popup?.tradeSearch ? TRADE_LANES : NINJA_LANES;
  const waiting = useSynced<HttpStatusState, string | null>(HTTP_STATUS_STORE, (s) =>
    waitingText(s, lanes),
  );
  const draft = useModDraft(popup?.seq ?? 0, popup?.trade?.rows ?? NO_ROWS);
  if (!popup) return null;
  if ((popup.style ?? view.style) === 'minimal')
    return (
      <MinimalPopup
        popup={popup}
        draft={draft}
        view={view}
        waiting={waiting ?? null}
        startDrag={startDrag}
      />
    );
  return (
    <section
      aria-label="Price check"
      className="w-[300px] animate-pop overflow-hidden rounded-[10px] border border-border bg-bg/95 text-sm shadow-xl"
    >
      <Header popup={popup} drag={view.drag} startDrag={startDrag} />
      <Body popup={popup} draft={draft} waiting={waiting ?? null} />
      <ItemSection popup={popup} draft={draft} />
      <Footer popup={popup} draft={draft} view={view} />
    </section>
  );
}
