// Inspector detail, price first: the answer card (the item, its price, one insight, the actions),
// then the body. Rares with a search: the listings as dots in the answer, the search filters next
// to the first listings below. Priced uniques and currency: the price chart wide, the item card
// beside it. Not priced yet: the item card next to what happened. Each card scrolls on its own.
import { AlertTriangle, Coins, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { NINJA_LANES, TRADE_LANES } from '@/core/net';
import { Button, Card, cn } from '@/shared/ui';
import { rareInsight, trendInsight } from '../detail-insight';
import { formatChaos } from '../format';
import { useNinjaHistory } from '../queries';
import { isTradeSearch } from '../rare-check';
import { dashboardSeries, HISTORY_DAYS, type InspectedItem } from '../recent-items';
import { canPrice, type PopupTrade } from '../state';
import { priceInspected } from '../store';
import { ItemAnswer } from './ItemAnswer';
import { ago, QuotePrice, TradePrice } from './PriceBlock';
import { PriceChart } from './PriceChart';
import { RarePanel } from './RarePanel';
import { WaitingNote } from './WaitingNote';
import { ItemCard } from './widgets/ItemCard';
import { ListingStrip } from './widgets/ListingStrip';

/** The body under the answer card: two cards side by side; `wide` gives the left one more room.
 * `fit`: the left card holds something that fills its height (the chart) and does not scroll. */
function Columns({
  left,
  right,
  wide,
  fit,
}: {
  left: ReactNode;
  right: ReactNode;
  wide?: boolean;
  fit?: boolean;
}) {
  return (
    <div
      className={cn(
        'grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4',
        wide
          ? 'grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
          : 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
      )}
    >
      {fit ? <Card className="flex min-h-0 flex-col">{left}</Card> : <Card fill>{left}</Card>}
      <Card fill>{right}</Card>
    </div>
  );
}

function RareView({ entry }: { entry: InspectedItem & { trade: PopupTrade } }) {
  const { trade } = entry;
  return (
    <>
      <ItemAnswer
        entry={entry}
        kind="Cheapest match"
        price={<TradePrice entry={entry} trade={trade} />}
        insight={rareInsight(trade, Date.now())}
      >
        <ListingStrip
          listings={trade.listings}
          medianChaos={trade.summary.medianChaos}
          rates={trade.rates}
          className="text-[11px]"
        />
      </ItemAnswer>
      {/* Keyed by entry, so edited filters reset when another check is selected. */}
      <RarePanel key={entry.id} entry={entry} />
    </>
  );
}

function QuoteView({
  entry,
}: {
  entry: InspectedItem & { quote: NonNullable<InspectedItem['quote']> };
}) {
  const { quote } = entry;
  // One cached history request per shown entry; the 7-day trend stays the fallback.
  const history = useNinjaHistory(entry.game, entry.league, quote.history);
  const series = dashboardSeries(quote, history.data, new Date().toISOString().slice(0, 10));
  // History points are one a day; a young item has fewer than HISTORY_DAYS of them.
  const days = series.fromHistory ? series.points.length : 7;
  return (
    <>
      <ItemAnswer
        entry={entry}
        kind={quote.quantity > 1 ? 'Price each' : 'Price'}
        price={
          <QuotePrice
            entry={entry}
            quote={quote}
            change24h={series.change24h}
            change7d={series.change7d}
          />
        }
        insight={trendInsight(series.points, days)}
      >
        {/* A priced entry only has a message when a re-check found nothing. */}
        {entry.message && (
          <p className={cn('text-sm', entry.status === 'error' ? 'text-danger' : 'text-muted')}>
            {entry.message}
          </p>
        )}
        {quote.confidence === 'low' && (
          <p className="flex items-center gap-1.5 text-sm text-danger">
            <AlertTriangle className="size-4 shrink-0" />{' '}
            {quote.gemLevelUsed !== undefined
              ? `Priced as a level ${quote.gemLevelUsed} gem: poe.ninja has no price for this level.`
              : 'Low confidence: few listings or an uncertain match.'}
          </p>
        )}
      </ItemAnswer>
      <Columns
        wide
        fit
        left={
          <PriceChart
            quote={{ ...quote, points: series.points }}
            label={
              series.fromHistory ? `${HISTORY_DAYS} days · poe.ninja` : '7 days · poe.ninja trend'
            }
          />
        }
        right={<ItemCard item={entry.item} />}
      />
    </>
  );
}

const UNPRICED_KIND: Partial<Record<InspectedItem['status'], string>> = {
  loading: 'Checking the price',
  unpriced: 'No price found',
  error: 'Price check failed',
};

/** Not priced (yet): loading, why not, and the last saved price. */
function Prompt({ entry }: { entry: InspectedItem }) {
  const trade = isTradeSearch(entry.item);
  const { status, message } = entry;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
      {status === 'loading' ? (
        <>
          <p className="flex items-center gap-1.5 text-muted">
            <Loader2 className="size-4 animate-spin" />
            {trade ? 'Searching trade…' : 'Checking poe.ninja…'}
          </p>
          <WaitingNote labels={trade ? TRADE_LANES : NINJA_LANES} />
        </>
      ) : (
        <>
          {entry.savedMinChaos !== undefined && status === 'inspected' && (
            <p className="text-sm text-muted">
              Last check:{' '}
              <span className="font-mono text-chaos">
                from {formatChaos(entry.savedMinChaos)} c
              </span>
              {' · '}
              {ago(entry.pricedAt ?? entry.at)}
            </p>
          )}
          {message && (
            <p className={status === 'error' ? 'text-sm text-danger' : 'text-sm text-muted'}>
              {message}
            </p>
          )}
          {canPrice(entry) && (
            <p className="text-xs text-muted">
              Check price{' '}
              {trade ? 'searches trade with the mods ticked by default.' : 'asks poe.ninja.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function UnpricedView({ entry }: { entry: InspectedItem }) {
  return (
    <>
      <ItemAnswer
        entry={entry}
        kind={UNPRICED_KIND[entry.status] ?? 'Not priced yet'}
        primary={
          canPrice(entry) ? (
            // One poe.ninja lookup (rares: one trade search) per click; no game input.
            <Button
              variant="primary"
              className="h-[34px] rounded-[7px] px-3.5 text-[13px] font-semibold"
              onClick={() => void priceInspected(entry.id)}
            >
              <Coins className="size-4" aria-hidden="true" /> Check price
            </Button>
          ) : undefined
        }
      />
      <Columns left={<ItemCard item={entry.item} />} right={<Prompt entry={entry} />} />
    </>
  );
}

export function Detail({ entry }: { entry: InspectedItem }) {
  const { trade, quote } = entry;
  if (trade) return <RareView entry={{ ...entry, trade }} />;
  if (quote && entry.status !== 'inspected') return <QuoteView entry={{ ...entry, quote }} />;
  return <UnpricedView entry={entry} />;
}
