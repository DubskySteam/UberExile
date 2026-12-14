// Run log side column: the last 7 days as bars, and the most run maps of the chosen period.
import type { DayCount, MapCount, MapStats } from '@uberexile/domain/session';
import { formatDuration } from '@/shared/lib/time';
import { Card, cn } from '@/shared/ui';
import type { MapNoun } from '../format';
import { formatRate } from '../tracker';

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const fullDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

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
    <Card title="Last 7 days" className="shrink-0">
      <ul className="flex h-20 gap-1.5 border-border border-b" aria-label={`${noun.many} per day`}>
        {days.map((d, i) => {
          const today = i === days.length - 1;
          const tip = `${fullDate.format(d.dayStart)}: ${d.count} ${d.count === 1 ? noun.one : noun.many}`;
          return (
            <li key={d.dayStart} className="flex flex-1 items-end" title={tip}>
              <div
                className={cn(
                  'w-full rounded-t-sm',
                  d.count === 0 ? 'bg-border' : today ? 'bg-accent-strong' : 'bg-accent/60',
                )}
                style={{ height: d.count > 0 ? `max(3px, ${(d.count / max) * 100}%)` : 2 }}
              />
              <span className="sr-only">{tip}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-1.5 pt-1" aria-hidden="true">
        {days.map((d, i) => (
          <span
            key={d.dayStart}
            className={cn(
              'flex-1 text-center text-xs',
              i === days.length - 1 ? 'text-accent' : 'text-muted',
            )}
          >
            {weekday.format(d.dayStart)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-muted text-xs">
        {stats.count === 0
          ? `No ${noun.many} in the last 7 days.`
          : `${stats.count} ${stats.count === 1 ? noun.one : noun.many} · ${formatRate(stats.mapsPerHour)} / hour · avg ${stats.avgMs !== null ? formatDuration(stats.avgMs) : '–'}`}
      </p>
    </Card>
  );
}

export function MostRunCard({ maps, period }: { maps: MapCount[]; period: string }) {
  return (
    <Card fill title={`Most run · ${period}`} className="flex-1">
      {maps.length === 0 ? (
        <p className="text-muted text-sm">Nothing yet.</p>
      ) : (
        <ol className="flex flex-col gap-2 text-sm">
          {maps.map((m) => (
            <li key={m.name} className="flex gap-2">
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              <span className="text-muted">×{m.count}</span>
              <span className="w-16 text-right font-mono text-text/80">
                {m.avgMs !== null ? formatDuration(m.avgMs) : '–'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
