// Overlay popup: the first trade listings as dots on a labelled chaos axis (listing-axis.ts).
// Equal prices stack, the cheapest is ringed, the median is a dashed line; divine listings sit
// on a stub of their own past a break.
import type { TradeListing } from '@uberexile/domain/market';
import { cn } from '@/shared/ui';
import { formatChaos, formatDivine } from '../../format';
import { type AxisPrice, listingAxis } from '../../listing-axis';

/** Vertical room per stacked dot, px. */
const LIFT = 7;
/** Room above the highest dot for the median label, px. */
const HEAD = 14;
/** Room under the axis for the tick labels, px. */
const FOOT = 16;

const prices = (listings: readonly TradeListing[]): AxisPrice[] =>
  listings.flatMap((l) => (l.price ? [l.price] : []));

/** Tick values are round steps: whole chaos ("1,000") or, below one chaos, hundredths ("0.05"). */
const tickLabel = (v: number) => (Number.isInteger(v) ? v.toLocaleString('en-US') : String(v));
/** "1 div", "1.5 div": the stub has little room. */
const divLabel = (v: number) => formatDivine(v).replace(/.?0+$/, '');

const pct = (at: number) => `${(at * 100).toFixed(2)}%`;

/** A listing; `axis` is the y of the axis line, `stack` lifts equal prices above each other. */
function Dot(p: {
  at: number;
  axis: number;
  stack: number;
  divine?: boolean;
  ring?: boolean;
  title: string;
}) {
  return (
    <span
      title={p.title}
      className={cn(
        'absolute size-2 -translate-x-1/2 rounded-full ring-2',
        p.divine ? 'bg-divine' : 'bg-chaos',
        p.ring ? 'ring-text' : 'ring-bg',
      )}
      style={{ left: pct(p.at), top: p.axis - 3 - p.stack * LIFT }}
    />
  );
}

export function ListingStrip({
  listings,
  medianChaos,
  rates,
  className,
}: {
  listings: readonly TradeListing[];
  medianChaos: number | null;
  /** Chaos per unit of the listings' other currencies (trade ids). */
  rates?: Readonly<Record<string, number>>;
  /** E.g. a larger text size on the page. */
  className?: string;
}) {
  const axis = listingAxis(prices(listings), medianChaos, rates);
  const shown = axis.dots.length + axis.divine.length;
  if (shown === 0) return null;
  const hasChaos = axis.dots.length > 0;
  const hasDivine = axis.divine.length > 0;
  const lift = Math.max(0, ...axis.dots.map((d) => d.stack), ...axis.divine.map((d) => d.stack));
  const y = HEAD + 4 + lift * LIFT;
  const height = y + FOOT;
  const dMin = axis.divine[0]?.amount ?? 0;
  const dMax = axis.divine.at(-1)?.amount ?? 0;
  const dAt = (amount: number) => (dMax > dMin ? (amount - dMin) / (dMax - dMin) : 0.5);
  const label = [
    `First ${shown} listings`,
    hasChaos && `${axis.dots.map((d) => formatChaos(d.chaos)).join(', ')} chaos`,
    hasDivine && `${axis.divine.map((d) => formatDivine(d.amount)).join(', ')} divine`,
    axis.median && `median ${formatChaos(axis.median.value)} chaos`,
  ]
    .filter(Boolean)
    .join('; ');

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('flex gap-1 font-mono text-[9px] text-muted', className)}
    >
      {hasChaos && (
        <div className="relative mx-3 flex-1" style={{ height }}>
          {axis.median && (
            <>
              <span
                className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-text"
                style={{ left: pct(axis.median.at) }}
              >
                med {formatChaos(axis.median.value)}
              </span>
              <span
                className="absolute border-l border-dashed border-muted"
                style={{ left: pct(axis.median.at), top: HEAD - 2, height: y - HEAD + 8 }}
              />
            </>
          )}
          <span className="absolute -inset-x-2 h-0.5 rounded-full bg-border" style={{ top: y }} />
          {axis.ticks.map((t) => (
            <span key={t.value}>
              <span
                className="absolute h-1 w-px bg-accent/50"
                style={{ left: pct(t.at), top: y + 2 }}
              />
              <span
                className="absolute -translate-x-1/2 whitespace-nowrap"
                style={{ left: pct(t.at), top: y + 5 }}
              >
                {tickLabel(t.value)} c
              </span>
            </span>
          ))}
          {axis.dots.map((d, i) => (
            <Dot
              // biome-ignore lint/suspicious/noArrayIndexKey: listings are positional
              key={i}
              at={d.at}
              axis={y}
              stack={d.stack}
              ring={d.cheapest}
              title={`${formatChaos(d.chaos)} c${d.cheapest ? ' (cheapest)' : ''}`}
            />
          ))}
        </div>
      )}
      {hasChaos && hasDivine && (
        // The break: the divine stub has a scale of its own.
        <span className="relative w-2.5 shrink-0" style={{ height }} aria-hidden>
          <span
            className="absolute left-0.5 h-3 w-0.5 -skew-x-[25deg] bg-muted"
            style={{ top: y - 5 }}
          />
          <span
            className="absolute left-1.5 h-3 w-0.5 -skew-x-[25deg] bg-muted"
            style={{ top: y - 5 }}
          />
        </span>
      )}
      {hasDivine && (
        <div className={cn('relative shrink-0', hasChaos ? 'w-14' : 'flex-1')} style={{ height }}>
          <span className="absolute inset-x-0 h-0.5 rounded-full bg-divine/30" style={{ top: y }} />
          <div className="absolute inset-x-2 inset-y-0">
            {axis.divine.map((d, i) => (
              <Dot
                // biome-ignore lint/suspicious/noArrayIndexKey: listings are positional
                key={i}
                at={dAt(d.amount)}
                axis={y}
                stack={d.stack}
                divine
                title={`${formatDivine(d.amount)} div`}
              />
            ))}
          </div>
          <span
            className="absolute inset-x-0 whitespace-nowrap text-center text-divine"
            style={{ top: y + 5 }}
          >
            {dMax > dMin ? `${divLabel(dMin)}–${divLabel(dMax)}` : divLabel(dMin)} div
          </span>
        </div>
      )}
    </div>
  );
}
