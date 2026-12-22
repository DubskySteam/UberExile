// The answer card's right side: the price to read first. Priced items: chaos large, the divine
// figure and the 24 h / 7 d change under it, where it came from. Rares: the cheapest match, the
// divine figure when the search holds a rate, and how many matched.
import { formatAge } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import { cheapestPrice, formatChaos, formatDivine } from '../format';
import type { InspectedItem } from '../recent-items';
import type { PopupQuote, PopupTrade } from '../state';

/** "just now", "25 min ago", "3 h ago". */
export function ago(at: number): string {
  const age = formatAge(new Date(at).toISOString(), Date.now());
  return age === '0 min' ? 'just now' : `${age} ago`;
}

/** "+9.1%" in green / "−0.8%" in red, "–" without a value. */
export function ChangeValue({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">–</span>;
  return (
    <span className={value >= 0 ? 'text-success' : 'text-danger'}>
      {value >= 0 ? '+' : '−'}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function Chip({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="rounded border border-border px-1.5 py-0.5 font-mono text-xs">
      <span className="text-muted">{label} </span>
      <ChangeValue value={value} />
    </span>
  );
}

/** The big figure: amount and its short unit. */
function Big({ amount, unit }: { amount: string; unit: string }) {
  return (
    <p className="flex items-baseline justify-end gap-2 text-chaos">
      <span className="font-mono text-[44px] leading-none font-bold">{amount}</span>
      <span className="text-[15px] font-semibold">{unit}</span>
    </p>
  );
}

export function QuotePrice({
  entry,
  quote,
  change24h,
  change7d,
}: {
  entry: InspectedItem;
  quote: PopupQuote;
  change24h: number | null;
  change7d: number | null;
}) {
  const listings =
    quote.listings === null
      ? null
      : `${Math.round(quote.listings).toLocaleString('en-US')} listings`;
  return (
    <div className={cn('shrink-0 text-right', entry.status === 'loading' && 'opacity-50')}>
      <Big amount={formatChaos(quote.chaos)} unit="c" />
      <div className="mt-1.5 flex items-center justify-end gap-1.5">
        {quote.divine !== null && (
          <span className="mr-1 font-mono text-[13px] font-semibold text-divine">
            {formatDivine(quote.divine)} div
          </span>
        )}
        <Chip label="24h" value={change24h} />
        <Chip label="7d" value={change7d} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {[
          quote.quantity > 1 &&
            `×${quote.quantity} = ${formatChaos(quote.chaos * quote.quantity)} c`,
          listings,
          `checked ${ago(entry.pricedAt ?? entry.at)}`,
          entry.league,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </div>
  );
}

export function TradePrice({ entry, trade }: { entry: InspectedItem; trade: PopupTrade }) {
  const { minChaos, medianChaos } = trade.summary;
  const divine =
    minChaos !== null && trade.divineChaos && minChaos / trade.divineChaos >= 0.01
      ? minChaos / trade.divineChaos
      : null;
  const cheapest = cheapestPrice(trade);
  return (
    <div className={cn('shrink-0 text-right', entry.status === 'loading' && 'opacity-50')}>
      <Big amount={cheapest?.amount ?? '–'} unit={cheapest?.unit ?? ''} />
      <p className="mt-1.5 text-[13px] text-muted">
        {divine !== null && (
          <span className="font-mono font-semibold text-divine">{formatDivine(divine)} div · </span>
        )}
        cheapest of <span className="text-text">{trade.total.toLocaleString('en-US')}</span>
      </p>
      <p className="mt-1 text-xs text-muted">
        {medianChaos !== null && (
          <>
            median <span className="font-mono text-text">{formatChaos(medianChaos)} c</span> of
            first {trade.listings.length} ·{' '}
          </>
        )}
        {ago(entry.pricedAt ?? entry.at)}
      </p>
    </div>
  );
}
