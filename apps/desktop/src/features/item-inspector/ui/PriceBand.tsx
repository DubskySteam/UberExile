// Inspector page: the band of price tiles under the item's name, the first thing to read.
import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

export interface Tile {
  label: string;
  value: ReactNode;
  /** Small line under the value (divine equivalent, league). */
  sub?: ReactNode;
  /** The headline price: bigger, chaos coloured. */
  main?: boolean;
  /** Tooltip for the whole tile. */
  title?: string;
}

/** One row of tiles; `stale` dims them while a new search runs. */
export function PriceBand({ tiles, stale = false }: { tiles: Tile[]; stale?: boolean }) {
  return (
    <div
      className={cn(
        'grid shrink-0 auto-cols-fr grid-flow-col gap-px overflow-hidden rounded-md border border-border bg-border',
        stale && 'opacity-50',
      )}
    >
      {tiles.map((t) => (
        <div key={t.label} title={t.title} className="flex min-w-0 flex-col bg-panel-2 px-3 py-2">
          <span className="text-[10px] tracking-[0.08em] text-muted uppercase">{t.label}</span>
          <span
            className={cn(
              'truncate font-mono',
              t.main ? 'text-2xl leading-tight font-semibold text-chaos' : 'text-lg leading-snug',
            )}
          >
            {t.value}
          </span>
          {t.sub && <span className="truncate text-xs text-muted">{t.sub}</span>}
        </div>
      ))}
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
