// Inspector header, right side: the price to read first. Priced items: price (chaos large,
// divine under it), 24 h / 7 d change and where it came from. Rares: the cheapest match and the
// median of the first listings.
import type { ReactNode } from 'react';
import { formatAge } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import { cheapestLabel, formatChaos, formatDivine } from '../format';
import type { InspectedItem } from '../recent-items';
import type { PopupQuote, PopupTrade } from '../state';

/** "just now", "25 min ago", "3 h ago". */
export function ago(at: number): string {
  const age = formatAge(new Date(at).toISOString(), Date.now());
  return age === '0 min' ? 'just now' : `${age} ago`;
}

const CAPTION = 'text-[11px] tracking-[0.08em] text-muted uppercase';

function Block({
  label,
  value,
  under,
  line,
  stale,
}: {
  label: string;
  value: ReactNode;
  under?: ReactNode;
  line: ReactNode;
  stale: boolean;
}) {
  return (
    <div className={cn('shrink-0 text-right', stale && 'opacity-50')}>
      <p className={CAPTION}>{label}</p>
      <p className="font-mono text-4xl text-chaos leading-tight">{value}</p>
      {under}
      <p className="mt-1 text-muted text-xs">{line}</p>
    </div>
  );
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
    <Block
      label={quote.quantity > 1 ? 'Price each' : 'Price'}
      value={`${formatChaos(quote.chaos)} c`}
      stale={entry.status === 'loading'}
      under={
        <div className="mt-1 flex items-center justify-end gap-1.5">
          {quote.divine !== null && (
            <span className="mr-1 font-mono text-divine text-sm">
              {formatDivine(quote.divine)} div
            </span>
          )}
          <Chip label="24h" value={change24h} />
          <Chip label="7d" value={change7d} />
        </div>
      }
      line={[
        quote.quantity > 1 && `×${quote.quantity} = ${formatChaos(quote.chaos * quote.quantity)} c`,
        listings,
        `checked ${ago(entry.pricedAt ?? entry.at)}`,
        entry.league,
      ]
        .filter(Boolean)
        .join(' · ')}
    />
  );
}

export function TradePrice({ entry, trade }: { entry: InspectedItem; trade: PopupTrade }) {
  const { minChaos, medianChaos } = trade.summary;
  const divine =
    minChaos !== null && trade.divineChaos && minChaos / trade.divineChaos >= 0.01
      ? minChaos / trade.divineChaos
      : null;
  return (
    <Block
      label="Cheapest match"
      value={cheapestLabel(trade)}
      stale={entry.status === 'loading'}
      under={
        divine !== null && (
          <p className="font-mono text-divine text-sm">{formatDivine(divine)} div</p>
        )
      }
      line={
        <>
          {medianChaos !== null && (
            <>
              median <span className="font-mono text-text">{formatChaos(medianChaos)} c</span> of
              first {trade.listings.length} ·{' '}
            </>
          )}
          <span className="text-text">{trade.total.toLocaleString('en-US')}</span> matches ·{' '}
          {ago(entry.pricedAt ?? entry.at)}
        </>
      }
    />
  );
}
