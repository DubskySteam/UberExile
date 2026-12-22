// Under the answer card: the last 7 days as bars, and the most run maps of the chosen period
// with the top map's share of the period.
import type { DayCount, MapCount, MapStats } from '@uberexile/domain/session';
import { formatClock } from '@/shared/lib/time';
import { Card, cn } from '@/shared/ui';
import { formatRate, type MapNoun } from '../format';
import type { TrackerPeriod } from '../tracker';

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const fullDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

const PERIOD_LABEL: Record<TrackerPeriod, string> = {
  session: 'session',
  week: '7 days',
  league: 'league',
};
/** End of the share sentence under Most run. */
const SHARE_SCOPE: Record<TrackerPeriod, string> = {
  session: 'this session',
  week: 'this week',
  league: 'this league',
};

const card = 'flex min-h-0 flex-col';
const meta = 'text-xs whitespace-nowrap text-muted';

/** Single series: bars from the baseline, today in the strong accent, per-bar tooltip. */
export function WeekCard({
  days,
  stats,
  noun,
}: {
  days: DayCount[];
  stats: MapStats;
  noun: MapNoun;
}) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <Card
      title="Last 7 days"
      className={card}
      actions={
        <span className={cn(meta, 'font-mono')}>
          {stats.count} {stats.count === 1 ? noun.one : noun.many}
        </span>
      }
    >
      <ul
        className="flex min-h-0 flex-1 gap-2 border-b border-border"
        aria-label={`${noun.many} per day`}
      >
        {days.map((d, i) => {
          const today = i === days.length - 1;
          const tip = `${fullDate.format(d.dayStart)}: ${d.count} ${d.count === 1 ? noun.one : noun.many}`;
          return (
            <li key={d.dayStart} className="flex flex-1 items-end" title={tip}>
              <div
                className={cn(
                  'w-full rounded-t-[3px]',
                  d.count === 0 ? 'bg-border' : today ? 'bg-accent-strong' : 'bg-accent/55',
                )}
                style={{ height: d.count > 0 ? `max(3px, ${(d.count / max) * 100}%)` : 2 }}
              />
              <span className="sr-only">{tip}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2 pt-1.5" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.dayStart} className="flex-1 text-center text-[11px] text-muted">
            {i === days.length - 1 ? 'Today' : weekday.format(d.dayStart)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {stats.count === 0
          ? `No ${noun.many} in the last 7 days.`
          : `${formatRate(stats.mapsPerHour)} / hour · average ${stats.avgMs !== null ? formatClock(stats.avgMs) : '–'}`}
      </p>
    </Card>
  );
}

export function MostRunCard({
  maps,
  total,
  period,
  noun,
}: {
  maps: MapCount[];
  /** Runs in the period, for the top map's share. */
  total: number;
  period: TrackerPeriod;
  noun: MapNoun;
}) {
  const top = maps[0];
  return (
    <Card
      title={`Most run · ${PERIOD_LABEL[period]}`}
      className={card}
      actions={<span className={meta}>average</span>}
    >
      {maps.length === 0 ? (
        <p className="text-sm text-muted">Nothing yet.</p>
      ) : (
        <ol className="min-h-0 flex-1 overflow-y-auto">
          {maps.map((m) => (
            <li
              key={m.name}
              className="flex h-[34px] items-center gap-2.5 border-b border-border/40 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              <span className="font-mono text-xs text-muted">×{m.count}</span>
              <span className="w-[50px] text-right font-mono font-semibold">
                {m.avgMs !== null ? formatClock(m.avgMs) : '–'}
              </span>
            </li>
          ))}
        </ol>
      )}
      {top && total > 0 && (
        <div className="mt-3 flex shrink-0 flex-col gap-1.5">
          <div className="h-1.5 rounded-full bg-bg/70" aria-hidden="true">
            <i
              className="block h-1.5 rounded-full bg-accent-strong"
              style={{ width: `${(top.count / total) * 100}%` }}
            />
          </div>
          <p className="truncate text-xs text-muted">
            {top.name} is {top.count} of your {total} {total === 1 ? noun.one : noun.many}{' '}
            {SHARE_SCOPE[period]}.
          </p>
        </div>
      )}
    </Card>
  );
}
