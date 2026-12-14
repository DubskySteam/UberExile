// History tab: finished trades by day (search + sold/bought from the header) on the left;
// what was earned (today, this session, last 7 days) and a row per day on the right. Totals stay
// per currency as traded: no conversion, no extra requests.
import {
  filterHistory,
  type HistoryEntry,
  localDay,
  startOfDay,
  type TradeTotals,
  totalsByDay,
  totalsSince,
} from '@uberexile/domain/whisper-trade';
import { useMemo } from 'react';
import { sessionStore } from '@/core/session/main';
import { useNow } from '@/shared/lib/use-now';
import { Card, cn } from '@/shared/ui';
import { tradeLedger } from '../ledger-store';
import { Amounts } from './Amounts';
import { HistoryList } from './HistoryList';
import { dayLabel } from './history-format';
import { useHistoryQuery } from './history-query';

/** Day labels and "today" only need to follow the clock to the minute. */
const DAY_TICK_MS = 60_000;

const trades = (n: number) => `${n} ${n === 1 ? 'trade' : 'trades'}`;

export function HistoryTab() {
  const entries = tradeLedger.useStore((s) => s.value);
  const text = useHistoryQuery((s) => s.text);
  const side = useHistoryQuery((s) => s.side);
  const now = useNow(DAY_TICK_MS);
  const today = localDay(now);
  const yesterday = localDay(new Date(now).setDate(new Date(now).getDate() - 1));
  const shown = useMemo(() => filterHistory(entries, { text, side }), [entries, text, side]);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @3xl:grid-rows-[minmax(0,1fr)]">
        <Card fill className="pt-2">
          {entries.length === 0 ? (
            <p className="pt-2 text-muted text-sm">
              Finished trades are listed here, with what you earned today and this session.
            </p>
          ) : shown.length === 0 ? (
            <p className="pt-2 text-muted text-sm">No finished trade matches.</p>
          ) : (
            <HistoryList entries={shown} today={today} yesterday={yesterday} />
          )}
        </Card>
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <EarnedCard entries={entries} now={now} />
          <PerDayCard entries={entries} today={today} yesterday={yesterday} />
        </div>
      </div>
    </div>
  );
}

function EarnedCard({ entries, now }: { entries: readonly HistoryEntry[]; now: number }) {
  const sessionStart = sessionStore.useStore((s) => s.startedAt);
  const dayStart = startOfDay(now);
  // Local midnight six calendar days back (setDate keeps DST days right), like the dashboard.
  const week = new Date(dayStart);
  week.setDate(week.getDate() - 6);
  const weekStart = week.getTime();
  const rows = useMemo(
    () => [
      { label: 'Today', t: totalsSince(entries, dayStart) },
      { label: 'This session', t: totalsSince(entries, sessionStart) },
      { label: 'Last 7 days', t: totalsSince(entries, weekStart) },
    ],
    [entries, dayStart, sessionStart, weekStart],
  );
  return (
    <Card title="Earned" className="shrink-0">
      <ul className="flex flex-col text-sm">
        {rows.map(({ label, t }) => (
          <EarnedRow key={label} label={label} t={t} />
        ))}
      </ul>
    </Card>
  );
}

function EarnedRow({ label, t }: { label: string; t: TradeTotals }) {
  return (
    <li className="flex items-baseline gap-3 border-border/60 border-t py-1.5 first:border-t-0">
      <span className="flex-1 text-muted">
        {label} · {trades(t.trades)}
      </span>
      <span className="flex justify-end">
        <Amounts list={t.earned} empty="–" className="justify-end" />
      </span>
    </li>
  );
}

function PerDayCard({
  entries,
  today,
  yesterday,
}: {
  entries: readonly HistoryEntry[];
  today: string;
  yesterday: string;
}) {
  const days = useMemo(() => totalsByDay(entries), [entries]);
  const max = Math.max(1, ...days.map((d) => d.trades));
  return (
    <Card fill title="Per day" className="flex-1">
      {days.length === 0 ? (
        <p className="text-muted text-sm">No trades yet.</p>
      ) : (
        <ul className="flex flex-col text-sm">
          {days.map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)_1.5rem_minmax(0,9rem)] items-center gap-2.5 py-1.5"
            >
              <span className={cn('truncate', d.day === today ? 'text-accent' : 'text-muted')}>
                {dayLabel(d.day, today, yesterday)}
              </span>
              <span className="h-2 rounded-full bg-panel-2">
                <span
                  className={cn(
                    'block h-2 rounded-full',
                    d.day === today ? 'bg-accent' : 'bg-accent/55',
                  )}
                  style={{ width: `${(d.trades / max) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-muted text-xs">{d.trades}</span>
              <span className="flex justify-end text-xs">
                <Amounts list={d.earned} empty="–" className="justify-end" />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
