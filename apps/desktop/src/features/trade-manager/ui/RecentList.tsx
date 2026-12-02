// Finished trades under a header per day, newest first: item and price on top, who and when
// beneath, so the list scans by item or by price.
import { type HistoryEntry, localDay, pricePaid } from '@uberexile/domain/whisper-trade';
import { useMemo } from 'react';
import { cn } from '@/shared/ui';
import { requestTitle } from '../format';
import { Amount } from './Amounts';
import { dayLabel, groupByDay } from './history-format';

/** Recent finished trades listed (the list scrolls; the file keeps the last 500). */
const RECENT = 100;

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export function RecentList({
  entries,
  today,
  yesterday,
}: {
  entries: readonly HistoryEntry[];
  today: string;
  yesterday: string;
}) {
  const groups = useMemo(() => groupByDay(entries.slice(0, RECENT), localDay), [entries]);
  return (
    <div className="flex flex-col">
      {groups.map((g) => (
        <section key={g.day} aria-label={dayLabel(g.day, today, yesterday)}>
          <h3 className="sticky top-0 z-10 bg-panel py-1 text-xs font-medium text-muted">
            {dayLabel(g.day, today, yesterday)}
            <span className="font-normal"> · {g.entries.length}</span>
          </h3>
          <ul className="flex flex-col">
            {g.entries.map((e) => (
              <Row key={e.id} entry={e} />
            ))}
          </ul>
        </section>
      ))}
      {entries.length > RECENT && (
        <p className="py-2 text-xs text-muted">
          Showing the latest {RECENT}. Daily totals count all {entries.length}.
        </p>
      )}
    </div>
  );
}

function Row({ entry: e }: { entry: HistoryEntry }) {
  const price = pricePaid(e.request);
  const sold = e.direction === 'incoming';
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-t border-border/60 py-1.5 text-sm first:border-t-0">
      <span className="truncate">{requestTitle(e.request)}</span>
      {price ? <Amount {...price} /> : <span className="text-xs text-muted">no price</span>}
      <span className="truncate text-xs text-muted">
        <span className={cn(sold ? 'text-success' : 'text-text')}>
          {sold ? 'Sold to' : 'Bought from'}
        </span>{' '}
        {e.player}
      </span>
      <span className="text-right text-xs text-muted tabular-nums">{time(e.finishedAt)}</span>
    </li>
  );
}
