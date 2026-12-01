// Inspector detail: item card + price for one entry. Laid out by the
// card's own width (container query), not the window's: side by side when there is room (each
// column scrolls on its own, the chart fills the price column), stacked when narrow.
import { tradeSearchUrl } from '@uberexile/domain/market';
import { AlertTriangle, Coins, Loader2, RefreshCw } from 'lucide-react';
import { NINJA_LANES, TRADE_LANES } from '@/core/net';
import { Button, Card, cn } from '@/shared/ui';
import { formatChaos, formatDivine } from '../format';
import { useNinjaHistory } from '../queries';
import { isTradeSearch } from '../rare-check';
import {
  dashboardSeries,
  HISTORY_DAYS,
  type InspectedItem,
  MAX_PINS,
  pinCount,
  useInspected,
} from '../recent-items';
import { canPrice, canRecheck } from '../state';
import { priceInspected, recheckInspected } from '../store';
import { LinkButton } from './LinkButton';
import { PriceChart } from './PriceChart';
import { checkedLabel, PinButton } from './Rail';
import { RarePanel } from './RarePanel';
import { WaitingNote } from './WaitingNote';
import { ItemCard } from './widgets/ItemCard';

function Change({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted">{label}</span>
      {value === null ? (
        <span className="font-mono text-muted">–</span>
      ) : (
        <span className={cn('font-mono', value >= 0 ? 'text-success' : 'text-danger')}>
          {value >= 0 ? '+' : ''}
          {value.toFixed(1)}%
        </span>
      )}
    </div>
  );
}

/**
 * Card header: pin, re-check, external links. In the header so the price column keeps
 * its height for the chart.
 */
function HeaderActions({ entry }: { entry: InspectedItem }) {
  const full = useInspected((s) => pinCount(s.items) >= MAX_PINS);
  const ninjaUrl = entry.status === 'priced' ? entry.quote?.ninjaUrl : undefined;
  const tradeUrl = tradeSearchUrl(entry.game, entry.league, entry.item);
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {canRecheck(entry) && (
        // One poe.ninja lookup per click in the current league; no game input.
        <Button
          className="px-2 py-1 text-xs"
          title="Look the price up again (current league)"
          onClick={() => void recheckInspected(entry.id)}
        >
          <RefreshCw className="size-3.5" /> Re-check
        </Button>
      )}
      {ninjaUrl && (
        <LinkButton compact url={ninjaUrl} label="poe.ninja" title="Open on poe.ninja" />
      )}
      {tradeUrl && <LinkButton compact url={tradeUrl} label="Trade" title="Search on trade" />}
      <PinButton entry={entry} full={full} className="border border-border" />
    </div>
  );
}

/** A restored rare pin: its last cheapest price (listings aren't stored), until checked again. */
function SavedPrice({ entry }: { entry: InspectedItem }) {
  if (entry.savedMinChaos === undefined || entry.status !== 'inspected') return null;
  return (
    <p className="text-sm text-muted">
      Last check: <span className="text-chaos">from {formatChaos(entry.savedMinChaos)} c</span>
      {' · '}
      {checkedLabel(entry, Date.now())}
    </p>
  );
}

function PriceBlock({ entry }: { entry: InspectedItem }) {
  const { league } = entry;
  const quote = entry.quote;
  // One cached history request per shown entry; the sparkline stays the fallback.
  const history = useNinjaHistory(entry.game, league, quote?.history);
  if (!quote) return null;
  const series = dashboardSeries(quote, history.data, new Date().toISOString().slice(0, 10));
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div className="flex flex-col">
          <span className="text-xs text-muted">Price</span>
          <span className="font-mono text-lg">
            <span className="text-chaos">{formatChaos(quote.chaos)} c</span>
            {quote.divine !== null && (
              <span className="text-divine"> · {formatDivine(quote.divine)} div</span>
            )}
          </span>
        </div>
        <Change label="24h" value={series.change24h} />
        <Change label="7d" value={series.change7d} />
        <div className="flex flex-col">
          <span className="text-xs text-muted">Listings</span>
          <span className="font-mono">
            {quote.listings === null ? '–' : Math.round(quote.listings)}
          </span>
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-xs text-muted">League</span>
          <span className="truncate">{league}</span>
        </div>
      </div>
      {quote.confidence === 'low' && (
        <p className="flex items-center gap-1.5 text-sm text-danger">
          <AlertTriangle className="size-4 shrink-0" /> Low confidence: few listings or an uncertain
          match.
        </p>
      )}
      <PriceChart
        quote={{ ...quote, points: series.points }}
        label={series.fromHistory ? `${HISTORY_DAYS} days · poe.ninja` : '7 days · poe.ninja trend'}
      />
    </div>
  );
}

function PriceArea({ entry }: { entry: InspectedItem }) {
  const { quote, status, message, trade } = entry;
  return (
    <>
      {status === 'loading' && !trade && (
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" />{' '}
          {isTradeSearch(entry.item) ? 'searching trade…' : 'checking poe.ninja…'}
        </p>
      )}
      {status === 'loading' && !trade && (
        <WaitingNote labels={isTradeSearch(entry.item) ? TRADE_LANES : NINJA_LANES} />
      )}
      {quote && status === 'priced' && <PriceBlock entry={entry} />}
      <SavedPrice entry={entry} />
      {/* A priced entry only has a message when a re-check found nothing. */}
      {message && (
        <p className={cn('text-sm', status === 'unpriced' ? 'text-muted' : 'text-danger')}>
          {message}
        </p>
      )}
      {/* Keyed by entry, so edited filters reset when another check is selected. */}
      {trade && <RarePanel key={entry.id} entry={{ ...entry, trade }} />}
      {canPrice(entry) && !trade && (
        // One poe.ninja lookup (rares: one trade search) per click; no game input.
        <div>
          <Button variant="primary" onClick={() => void priceInspected(entry.id)}>
            <Coins className="size-4" /> Check price
          </Button>
        </div>
      )}
    </>
  );
}

export function Detail({ entry }: { entry: InspectedItem }) {
  return (
    // The item card shows name + base, so the card title is the item class.
    <Card
      fill
      title={entry.item.itemClass ?? entry.title}
      actions={<HeaderActions entry={entry} />}
    >
      <div className="@container h-full">
        <div className="grid gap-4 @2xl:h-full @2xl:grid-cols-[minmax(17rem,2fr)_minmax(0,3fr)] @2xl:grid-rows-[minmax(0,1fr)]">
          <div className="min-w-0 @2xl:min-h-0 @2xl:overflow-y-auto">
            <ItemCard item={entry.item} />
          </div>
          <div className="flex min-w-0 flex-col gap-3 @2xl:min-h-0 @2xl:overflow-y-auto">
            <PriceArea entry={entry} />
          </div>
        </div>
      </div>
    </Card>
  );
}
