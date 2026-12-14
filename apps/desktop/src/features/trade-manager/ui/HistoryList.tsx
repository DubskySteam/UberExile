// History tab, left: finished trades under a header per day, newest first. One line per trade:
// item, who, price, time.
import { type HistoryEntry, localDay, pricePaid } from '@uberexile/domain/whisper-trade';
import { useMemo } from 'react';
import { cn } from '@/shared/ui';
import { requestTitle } from '../format';
import { Amount } from './Amounts';
import { dayLabel, groupByDay } from './history-format';

/** Recent finished trades listed (the list scrolls; the file keeps the last 500). */
const RECENT = 200;

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export function HistoryList({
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
          <h3 className="sticky top-0 z-10 bg-panel pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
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
          Showing the latest {RECENT} of {entries.length}.
        </p>
      )}
    </div>
  );
}

function Row({ entry: e }: { entry: HistoryEntry }) {
  const price = pricePaid(e.request);
  const sold = e.direction === 'incoming';
  return (
    <li className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_7.5rem_4.5rem] items-baseline gap-x-3 border-t border-border/60 py-1.5 text-sm first:border-t-0">
      <span className="truncate" title={requestTitle(e.request)}>
        {requestTitle(e.request)}
      </span>
      <span className="truncate text-muted">
        <span className={cn(sold ? 'text-success' : 'text-text/80')}>
          {sold ? 'Sold to' : 'Bought from'}
        </span>{' '}
        {e.player}
      </span>
      <span className="whitespace-nowrap text-right">
        {price ? <Amount {...price} /> : <span className="text-muted">–</span>}
      </span>
      <span className="whitespace-nowrap text-right text-muted tabular-nums">
        {time(e.finishedAt)}
      </span>
    </li>
  );
}
