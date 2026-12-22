// History rail: finished trades under a header per day (with the day's total), newest first. One
// line per trade: time, item, price; who it was with in the row's tooltip.
import {
  type HistoryEntry,
  type HistorySide,
  localDay,
  pricePaid,
  totalsByDay,
} from '@uberexile/domain/whisper-trade';
import { ArrowUpRight } from 'lucide-react';
import { useMemo } from 'react';
import { requestTitle } from '../format';
import { Amount } from './Amounts';
import { dayLabel, formatShort, groupByDay } from './history-format';

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export function HistoryList({
  entries,
  today,
  side,
}: {
  entries: readonly HistoryEntry[];
  today: string;
  side: HistorySide;
}) {
  const groups = useMemo(() => groupByDay(entries, localDay), [entries]);
  return groups.map((g) => {
    const label = dayLabel(g.day, today);
    const totals = totalsByDay(g.entries)[0];
    const total = totals ? formatShort(side === 'bought' ? totals.spent : totals.earned) : '';
    return (
      <section key={g.day} aria-label={label} className="shrink-0">
        <h3 className="sticky top-0 z-10 flex justify-between gap-3 bg-panel px-1.5 pt-2 pb-1 text-[11px] font-normal tracking-[0.08em] text-muted uppercase">
          <span>{label}</span>
          <span className="font-mono">{total}</span>
        </h3>
        <ul>
          {g.entries.map((e) => (
            <Row key={e.id} entry={e} />
          ))}
        </ul>
      </section>
    );
  });
}

function Row({ entry: e }: { entry: HistoryEntry }) {
  const price = pricePaid(e.request);
  const bought = e.direction === 'outgoing';
  const item = requestTitle(e.request);
  return (
    <li
      title={`${item} · ${bought ? 'bought from' : 'sold to'} ${e.player}`}
      className="grid h-[31px] grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1.5 text-[13px] hover:bg-panel-2"
    >
      <span className="truncate font-mono text-[11.5px] text-muted">{time(e.finishedAt)}</span>
      <span className="flex min-w-0 items-center gap-1">
        {bought && (
          <ArrowUpRight
            className="size-3 shrink-0 text-buy"
            strokeWidth={2.6}
            aria-label="Bought"
          />
        )}
        <span className="truncate">{item}</span>
      </span>
      {price ? (
        <Amount {...price} className="max-w-36 font-mono font-semibold" />
      ) : (
        <span className="text-muted">–</span>
      )}
    </li>
  );
}
