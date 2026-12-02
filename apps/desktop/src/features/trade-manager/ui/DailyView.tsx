// Daily totals: a bar per day for the last two weeks (trades finished), then one table row per
// day with trades: what was earned and spent per currency, and how many trades.
import {
  type DayTotals,
  type HistoryEntry,
  recentDays,
  totalsByDay,
} from '@uberexile/domain/whisper-trade';
import { useMemo, useState } from 'react';
import { cn } from '@/shared/ui';
import { Amounts } from './Amounts';
import { dayLabel, formatAmount } from './history-format';

const DAYS = 14;

export function DailyView({
  entries,
  now,
  today,
  yesterday,
}: {
  entries: readonly HistoryEntry[];
  now: number;
  today: string;
  yesterday: string;
}) {
  const days = useMemo(() => recentDays(entries, DAYS, now), [entries, now]);
  const rows = useMemo(() => totalsByDay(entries), [entries]);
  const label = (day: string) => dayLabel(day, today, yesterday);
  return (
    <div className="flex flex-col gap-3">
      <DayChart days={days} label={label} />
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
          <tr>
            <th className="py-1 font-normal">Day</th>
            <th className="font-normal">Earned</th>
            <th className="font-normal">Spent</th>
            <th className="text-right font-normal">Trades</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.day} className="border-t border-border align-top">
              <td className="py-1.5 pr-2 whitespace-nowrap text-muted">{label(t.day)}</td>
              <td className="py-1.5 pr-2">
                <Amounts list={t.earned} empty="–" className="flex-col" />
              </td>
              <td className="py-1.5 pr-2 text-muted">
                <Amounts list={t.spent} empty="–" className="flex-col" />
              </td>
              <td className="py-1.5 text-right text-muted tabular-nums">{t.trades}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DayChart({ days, label }: { days: DayTotals[]; label(day: string): string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.trades));
  const total = days.reduce((n, d) => n + d.trades, 0);
  const shown = hover === null ? null : days[hover];
  const last = days.length - 1;
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex min-h-5 flex-wrap items-baseline gap-x-2 text-xs">
        {shown ? (
          <>
            <span className="text-text">{label(shown.day)}</span>
            <span className="text-muted tabular-nums">
              {shown.trades} {shown.trades === 1 ? 'trade' : 'trades'}
            </span>
            <Amounts list={shown.earned} empty="" />
          </>
        ) : (
          <span className="text-muted">
            Last {days.length} days: {formatAmount(total)} {total === 1 ? 'trade' : 'trades'}
          </span>
        )}
      </figcaption>
      <div
        role="img"
        aria-label={`Trades per day, last ${days.length} days: ${days.map((d) => `${label(d.day)} ${d.trades}`).join(', ')}`}
        className="flex h-16 items-end gap-0.5"
        onPointerLeave={() => setHover(null)}
      >
        {days.map((d, i) => (
          <div
            key={d.day}
            className="flex h-full flex-1 items-end"
            onPointerEnter={() => setHover(i)}
          >
            <div
              className={cn(
                'w-full rounded-t transition-colors duration-100',
                d.trades === 0
                  ? 'h-0.5 bg-border'
                  : i === hover || (hover === null && i === last)
                    ? 'bg-accent'
                    : 'bg-accent/55',
              )}
              style={
                d.trades > 0 ? { height: `${Math.max(8, (d.trades / max) * 100)}%` } : undefined
              }
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-muted">
        <span>{days[0] && label(days[0].day)}</span>
        <span>Today</span>
      </div>
    </figure>
  );
}
