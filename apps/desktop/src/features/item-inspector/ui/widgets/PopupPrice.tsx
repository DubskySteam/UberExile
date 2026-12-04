// Overlay popup: the price block, the first thing the eye lands on. Trade (rares): the cheapest
// listing, the median and the listing strip. poe.ninja: the price, its 7-day change and sparkline.
import type { PricePoint } from '@uberexile/domain/market';
import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';
import {
  changePercent,
  cheapestLabel,
  cheapestNative,
  formatChaos,
  formatDivine,
} from '../../format';
import type { PopupQuote, PopupTrade } from '../../state';
import { ListingStrip } from './ListingStrip';

const BIG = 'font-mono text-[28px] font-semibold leading-tight text-chaos';
const CAPTION = 'text-[10px] uppercase tracking-[0.08em] text-muted';

/**
 * `note` replaces the caption line (search running, mods changed) and `stale` dims the rest, so
 * the popup keeps its height and the mods never move under the pointer.
 */
export function TradePrice({
  trade,
  note,
  stale = false,
}: {
  trade: PopupTrade;
  note?: ReactNode;
  stale?: boolean;
}) {
  const { minChaos, medianChaos } = trade.summary;
  const shown = trade.listings.length;
  const native = cheapestNative(trade);
  return (
    <div>
      {note ?? (
        <p className="text-[11px] text-muted">
          Cheapest of {trade.total} {trade.total === 1 ? 'match' : 'matches'} on trade
        </p>
      )}
      <div className={cn(stale && 'opacity-45')}>
        <div className="flex items-baseline gap-2.5">
          <span className={BIG}>{cheapestLabel(trade)}</span>
          {native && (
            <span className="font-mono text-sm text-text" title="The cheapest listing's own price">
              {native}
            </span>
          )}
          {!native &&
            minChaos !== null &&
            trade.divineChaos &&
            minChaos / trade.divineChaos >= 0.01 && (
              <span className="font-mono text-sm text-divine">
                {formatDivine(minChaos / trade.divineChaos)} div
              </span>
            )}
          <span className="flex-1" />
          {medianChaos !== null && (
            <span className="text-xs text-muted">
              median <span className="font-mono text-text">{formatChaos(medianChaos)} c</span>
            </span>
          )}
        </div>
        {shown > 1 && (
          <>
            <p className={cn(CAPTION, 'mt-2 mb-0.5')}>First {shown} listings by asking price</p>
            <ListingStrip listings={trade.listings} medianChaos={medianChaos} rates={trade.rates} />
          </>
        )}
      </div>
    </div>
  );
}

function Sparkline({ points, up }: { points: PricePoint[]; up: boolean }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.chaos);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const path = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 26}`)
    .join(' ');
  return (
    <svg
      viewBox="0 0 100 30"
      className="h-8 w-full"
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

export function NinjaPrice({ quote }: { quote: PopupQuote }) {
  const change = changePercent(quote.points);
  const up = (change ?? 0) >= 0;
  return (
    <div>
      <p className="flex justify-between text-[11px] text-muted">
        <span>poe.ninja{quote.quantity > 1 && ' · each'}</span>
        {quote.listings !== null && <span>{Math.round(quote.listings)} listed</span>}
      </p>
      <div className="flex items-baseline gap-2.5">
        <span className={BIG}>{formatChaos(quote.chaos)} c</span>
        {quote.divine !== null && (
          <span className="font-mono text-sm text-divine">{formatDivine(quote.divine)} div</span>
        )}
        <span className="flex-1" />
        {change !== null && (
          <span
            className={cn('font-mono text-xs', up ? 'text-success' : 'text-danger')}
            title="Change over the last 7 days"
          >
            {up ? '+' : '−'}
            {Math.abs(change).toFixed(change !== 0 && Math.abs(change) < 10 ? 1 : 0)}% 7d
          </span>
        )}
      </div>
      {quote.quantity > 1 && (
        <p className="font-mono text-xs text-muted">
          ×{quote.quantity} = {formatChaos(quote.chaos * quote.quantity)} c
        </p>
      )}
      <Sparkline points={quote.points} up={up} />
      {quote.confidence === 'low' && (
        <p className="mt-1 flex items-center gap-1 text-xs text-danger">
          <AlertTriangle className="size-3.5" />{' '}
          {quote.gemLevelUsed !== undefined
            ? `Priced as a level ${quote.gemLevelUsed} gem: poe.ninja has no price for this level`
            : 'Low confidence: few listings behind this price'}
        </p>
      )}
    </div>
  );
}
