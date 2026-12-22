// One row per act: split, segment (gold a new best, red slower than the best), against the best
// run, the best segment and deaths. The act being played reads "running" (or "died", where a
// Hardcore run ended); acts ahead show the best run's split, dimmed.
import { formatClock } from '@/shared/lib/time';
import { Card, cn } from '@/shared/ui';
import { formatDelta, formatSplit } from '../format';
import type { ViewRow } from '../view';

const COLUMNS = 'grid grid-cols-[54px_repeat(4,minmax(0,1fr))_56px] gap-2.5';

export function SplitsTable({ rows }: { rows: readonly ViewRow[] }) {
  return (
    <Card fill title="Splits" aria-label="Splits" actions={<Legend />}>
      <div
        className={cn(
          COLUMNS,
          'border-b border-border/70 pb-1.5 text-[11px] tracking-[0.08em] text-muted',
        )}
      >
        <span>ACT</span>
        <span className="text-right">SPLIT</span>
        <span className="text-right">SEGMENT</span>
        <span className="text-right">VS BEST RUN</span>
        <span className="text-right">BEST SEGMENT</span>
        <span className="text-right">DEATHS</span>
      </div>
      {rows.map((r) => (
        <Row key={r.act} row={r} />
      ))}
    </Card>
  );
}

function Legend() {
  return (
    <span className="text-xs text-muted">
      <b className="text-accent-strong">■</b> new best segment{' '}
      <b className="ml-2.5 text-danger">■</b> slower than your best
    </span>
  );
}

function Row({ row: r }: { row: ViewRow }) {
  const todo = r.state === 'todo';
  return (
    <div
      className={cn(
        COLUMNS,
        'h-[30px] items-center border-b border-border/40 font-mono text-[13px]',
        (r.state === 'running' || r.state === 'died') && 'bg-panel-2',
        todo ? 'text-muted/70' : 'text-text',
      )}
    >
      <span className="font-sans">Act {r.act}</span>
      <span className="text-right">
        {r.state === 'running' ? (
          'running'
        ) : r.state === 'died' ? (
          <span className="font-sans text-danger">died</span>
        ) : r.split !== null ? (
          formatSplit(r.split)
        ) : (
          ''
        )}
      </span>
      <span
        className={cn(
          'text-right font-semibold',
          r.state === 'done' && r.mark === 'best' && 'text-accent-strong',
          r.state === 'done' && r.mark === 'slower' && 'text-danger',
        )}
      >
        {!todo && r.segment !== null ? formatClock(r.segment) : ''}
      </span>
      <span
        className={cn(
          'text-right',
          r.vsBest !== null && (r.vsBest < 0 ? 'text-success' : r.vsBest > 0 ? 'text-danger' : ''),
        )}
      >
        {r.state === 'done' && r.vsBest !== null ? formatDelta(r.vsBest) : ''}
      </span>
      <span className="text-right text-muted">
        {r.bestSegment !== null ? formatClock(r.bestSegment) : ''}
      </span>
      <span className="text-right text-muted">{todo ? '' : r.deaths}</span>
    </div>
  );
}
