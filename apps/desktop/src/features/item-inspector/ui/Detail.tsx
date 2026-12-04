// Inspector detail, price first: the item's header, a band of price tiles, then the body.
// Rares with a search: filters next to listings. Priced uniques and currency: item card next
// to the price chart. Not priced yet: item card next to what to do about it. Laid out by the
// card's own width (container query); each column scrolls on its own.
import { AlertTriangle, Coins, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { NINJA_LANES, TRADE_LANES } from '@/core/net';
import { formatAge } from '@/shared/lib/time';
import { Button, Card } from '@/shared/ui';
import { cheapestLabel, formatChaos, formatDivine } from '../format';
import { useNinjaHistory } from '../queries';
import { isTradeSearch } from '../rare-check';
import { dashboardSeries, HISTORY_DAYS, type InspectedItem } from '../recent-items';
import { canPrice, type PopupTrade } from '../state';
import { priceInspected } from '../store';
import { DetailHeader } from './DetailHeader';
import { ChangeValue, PriceBand, type Tile } from './PriceBand';
import { PriceChart } from './PriceChart';
import { RarePanel } from './RarePanel';
import { useHotkeyLabels } from './use-hotkey-labels';
import { WaitingNote } from './WaitingNote';
import { ItemCard } from './widgets/ItemCard';

/** "just now", "25 min ago", "3 h ago". */
function ago(at: number): string {
  const age = formatAge(new Date(at).toISOString(), Date.now());
  return age === '0 min' ? 'just now' : `${age} ago`;
}

const checkedTile = (entry: InspectedItem): Tile => ({
  label: 'Checked',
  value: <span className="font-sans text-base">{ago(entry.pricedAt ?? entry.at)}</span>,
  sub: entry.league,
});

/** Two columns from the card's width up, stacked below it. */
function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid min-h-0 flex-1 gap-4 @2xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @2xl:grid-rows-[minmax(0,1fr)]">
      <div className="min-w-0 @2xl:min-h-0 @2xl:overflow-y-auto">{left}</div>
      <div className="flex min-w-0 flex-col gap-3 @2xl:min-h-0 @2xl:overflow-y-auto">{right}</div>
    </div>
  );
}

function RareView({ entry }: { entry: InspectedItem & { trade: PopupTrade } }) {
  const { trade } = entry;
  const { minChaos, medianChaos } = trade.summary;
  const tiles: Tile[] = [
    {
      label: 'Cheapest',
      main: true,
      value: cheapestLabel(trade),
      sub:
        minChaos !== null && trade.divineChaos && minChaos / trade.divineChaos >= 0.01 ? (
          <span className="font-mono text-divine">
            {formatDivine(minChaos / trade.divineChaos)} div
          </span>
        ) : undefined,
    },
    {
      label: `Median of first ${trade.listings.length}`,
      value: medianChaos === null ? '–' : `${formatChaos(medianChaos)} c`,
    },
    { label: 'Matches', value: trade.total.toLocaleString('en-US') },
    checkedTile(entry),
  ];
  return (
    <>
      <PriceBand tiles={tiles} stale={entry.status === 'loading'} />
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
  const tiles: Tile[] = [
    {
      label: quote.quantity > 1 ? 'Price each' : 'Price',
      main: true,
      value: `${formatChaos(quote.chaos)} c`,
      sub:
        quote.divine !== null ? (
          <span className="font-mono text-divine">{formatDivine(quote.divine)} div</span>
        ) : quote.quantity > 1 ? (
          `×${quote.quantity} = ${formatChaos(quote.chaos * quote.quantity)} c`
        ) : undefined,
    },
    { label: '24h', value: <ChangeValue value={series.change24h} /> },
    { label: '7d', value: <ChangeValue value={series.change7d} /> },
    {
      label: 'Listings',
      value: quote.listings === null ? '–' : Math.round(quote.listings).toLocaleString('en-US'),
    },
    checkedTile(entry),
  ];
  return (
    <>
      <PriceBand tiles={tiles} stale={entry.status === 'loading'} />
      {/* A priced entry only has a message when a re-check found nothing. */}
      {entry.message && (
        <p
          className={
            entry.status === 'error'
              ? 'shrink-0 text-sm text-danger'
              : 'shrink-0 text-sm text-muted'
          }
        >
          {entry.message}
        </p>
      )}
      {quote.confidence === 'low' && (
        <p className="flex shrink-0 items-center gap-1.5 text-sm text-danger">
          <AlertTriangle className="size-4 shrink-0" />{' '}
          {quote.gemLevelUsed !== undefined
            ? `Priced as a level ${quote.gemLevelUsed} gem: poe.ninja has no price for this level.`
            : 'Low confidence: few listings or an uncertain match.'}
        </p>
      )}
      <Columns
        left={<ItemCard item={entry.item} />}
        right={
          <PriceChart
            quote={{ ...quote, points: series.points }}
            label={
              series.fromHistory ? `${HISTORY_DAYS} days · poe.ninja` : '7 days · poe.ninja trend'
            }
          />
        }
      />
    </>
  );
}

/** Not priced (yet): loading, why not, the last saved price, and how to price it. */
function Prompt({ entry }: { entry: InspectedItem }) {
  const keys = useHotkeyLabels();
  const trade = isTradeSearch(entry.item);
  const { status, message } = entry;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border border-border border-dashed p-6 text-center">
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
            <>
              {/* One poe.ninja lookup (rares: one trade search) per click; no game input. */}
              <Button variant="primary" onClick={() => void priceInspected(entry.id)}>
                <Coins className="size-4" /> Check price
              </Button>
              <p className="text-xs text-muted">
                {trade ? 'Searches trade with the mods ticked by default.' : 'Asks poe.ninja.'}
                {keys.price && (
                  <>
                    {' '}
                    In game: hover the item and press{' '}
                    <kbd className="font-mono text-text">{keys.price}</kbd>.
                  </>
                )}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function Detail({ entry }: { entry: InspectedItem }) {
  const { trade, quote } = entry;
  let body: ReactNode;
  if (trade) body = <RareView entry={{ ...entry, trade }} />;
  else if (quote && entry.status !== 'inspected') body = <QuoteView entry={{ ...entry, quote }} />;
  else body = <Columns left={<ItemCard item={entry.item} />} right={<Prompt entry={entry} />} />;
  return (
    <Card fill className="flex-1">
      <div className="@container flex h-full flex-col gap-4">
        <DetailHeader entry={entry} />
        {body}
      </div>
    </Card>
  );
}
