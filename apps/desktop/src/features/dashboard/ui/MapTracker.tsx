// Map tracker card: one period at a time (session · 7 days · league) with big
// numbers, and the maps-per-day bars filling the rest of the card.
import type { DayCount } from '@uberexile/domain/session';
import { useFeatureSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { Card, Segmented, Stat } from '@/shared/ui';
import { dashboardSettingsOwner } from '../settings';
import { formatRate, pickColumn, type TrackerData, type TrackerPeriod } from '../tracker';

const PERIODS: { value: TrackerPeriod; label: string }[] = [
  { value: 'session', label: 'Session' },
  { value: 'week', label: '7 days' },
  { value: 'league', label: 'League' },
];

const light = 'border-0 bg-transparent px-0 py-0';
/** Numbers grow with the content area (the page root is the container). */
const grow = '@5xl:text-4xl';

export function MapTracker({ data, league }: { data: TrackerData; league: string }) {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const { id, label, stats } = pickColumn(data, settings.trackerPeriod);
  return (
    <Card
      fill
      title="Map tracker"
      actions={
        <Segmented<TrackerPeriod>
          aria-label="Map tracker period"
          value={id}
          onChange={(trackerPeriod) => update({ trackerPeriod })}
          options={PERIODS}
        />
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-4">
        <p className="text-muted text-xs">
          {label}
          {id === 'league' && league ? ` · ${league}` : ''}
        </p>
        <div className="grid grid-cols-3 gap-4">
          <Stat className={light} valueClassName={grow} label="Maps" value={stats.count} />
          <Stat
            className={light}
            valueClassName={grow}
            label="Maps / hour"
            value={formatRate(stats.mapsPerHour)}
          />
          <Stat
            className={light}
            valueClassName={grow}
            label="Avg map"
            value={stats.avgMs !== null ? formatDuration(stats.avgMs) : '–'}
          />
        </div>
        <PerDayBars days={data.perDay} />
      </div>
    </Card>
  );
}

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const fullDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

/** Single series: accent bars from the baseline, 2px gap, rounded data ends, per-bar tooltip. */
function PerDayBars({ days }: { days: DayCount[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((n, d) => n + d.count, 0);
  return (
    <figure className="flex min-h-24 flex-1 flex-col">
      <figcaption className="mb-1 text-muted text-xs">Maps per day · last 7 days</figcaption>
      {total === 0 ? (
        <p className="text-muted text-sm">No maps in the last 7 days.</p>
      ) : (
        <ul className="flex min-h-0 flex-1 gap-0.5" aria-label="Maps per day">
          {days.map((d) => {
            const tip = `${fullDate.format(d.dayStart)}: ${d.count} ${d.count === 1 ? 'map' : 'maps'}`;
            const pct = (d.count / max) * 100;
            return (
              <li key={d.dayStart} className="flex flex-1 flex-col items-center" title={tip}>
                <div className="flex w-full flex-1 items-end rounded-sm hover:bg-panel-2">
                  <div
                    className="w-full rounded-t bg-accent"
                    style={{ height: d.count > 0 ? `max(2px, ${pct}%)` : 0 }}
                  />
                </div>
                <div className="mt-1 w-full border-border border-t pt-0.5 text-center text-muted text-xs">
                  {weekday.format(d.dayStart)}
                </div>
                <span className="sr-only">{tip}</span>
              </li>
            );
          })}
        </ul>
      )}
    </figure>
  );
}
