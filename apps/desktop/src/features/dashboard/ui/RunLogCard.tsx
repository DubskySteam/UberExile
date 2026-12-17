// Main card: the runs of the chosen period as a table (newest first, duration bars scaled to
// the longest run), or today's zones. The list scrolls inside the card.
import type { SessionState } from '@uberexile/domain/session';
import { useFeatureSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { Card, cn, Segmented } from '@/shared/ui';
import { capitalize, type MapNoun } from '../format';
import type { RunLog } from '../run-log';
import { type ActivityTab, dashboardSettingsOwner } from '../settings';
import type { TrackerPeriod } from '../tracker';
import { ZonesList } from './ZonesList';

const PERIODS: { value: TrackerPeriod; label: string }[] = [
  { value: 'session', label: 'Session' },
  { value: 'week', label: '7 days' },
  { value: 'league', label: 'League' },
];

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const dayTime = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

interface Props {
  log: RunLog;
  session: SessionState;
  noun: MapNoun;
}

export function RunLogCard({ log, session, noun }: Props) {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const view = settings.activityTab;
  return (
    <Card
      fill
      title={view === 'runs' ? noun.runs : 'Zones'}
      actions={
        <div className="flex items-center gap-2">
          <Segmented<ActivityTab>
            aria-label="Run log view"
            value={view}
            onChange={(activityTab) => update({ activityTab })}
            options={[
              { value: 'runs', label: 'Runs' },
              { value: 'zones', label: 'Zones' },
            ]}
          />
          {view === 'runs' && (
            <Segmented<TrackerPeriod>
              aria-label="Run log period"
              value={settings.trackerPeriod}
              onChange={(trackerPeriod) => update({ trackerPeriod })}
              options={PERIODS}
            />
          )}
        </div>
      }
    >
      {view === 'zones' ? (
        <ZonesList session={session} />
      ) : log.rows.length === 0 ? (
        <p className="text-muted text-sm">No {noun.many} in this period yet.</p>
      ) : (
        <RunTable log={log} noun={noun} session={settings.trackerPeriod === 'session'} />
      )}
    </Card>
  );
}

const th =
  'sticky top-0 bg-panel px-2 pb-2 font-semibold text-muted text-xs uppercase tracking-wide';

function RunTable({ log, noun, session }: { log: RunLog; noun: MapNoun; session: boolean }) {
  const started = session ? time : dayTime;
  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
      <thead>
        <tr className="text-left">
          <th scope="col" className={cn(th, 'w-[8%]')}>
            #
          </th>
          <th scope="col" className={cn(th, 'w-[31%]')}>
            {capitalize(noun.one)}
          </th>
          <th scope="col" className={cn(th, 'w-[9%]')}>
            Lvl
          </th>
          <th scope="col" className={cn(th, 'w-[20%]')}>
            Duration
          </th>
          <th scope="col" className={cn(th, 'w-[12%] text-right')}>
            Time
          </th>
          <th scope="col" className={cn(th, 'w-[20%] text-right')}>
            Started
          </th>
        </tr>
      </thead>
      <tbody>
        {log.rows.map((r) => {
          const tone = r.running ? 'text-accent' : r.fastest ? 'text-success' : undefined;
          const pct = log.maxMs > 0 ? (r.ms / log.maxMs) * 100 : 0;
          return (
            <tr
              key={r.startedAt}
              className="[&>td]:border-border/50 [&>td]:border-t [&>td]:px-2 [&>td]:py-1.5"
            >
              <td className="font-mono text-muted text-xs">{r.index}</td>
              <td className={cn('truncate', r.running && 'text-accent')}>
                {r.name}
                {r.deaths > 0 && (
                  <span className="text-danger text-xs">
                    {' '}
                    · {r.deaths === 1 ? 'died' : `died ×${r.deaths}`}
                  </span>
                )}
              </td>
              <td className="text-muted">{r.areaLevel ?? '–'}</td>
              <td>
                <div
                  className={cn(
                    'h-1.5 rounded-full',
                    r.running ? 'bg-accent' : r.fastest ? 'bg-success/80' : 'bg-accent/40',
                  )}
                  style={{ width: `${Math.max(2, pct)}%` }}
                  title={r.fastest ? `Fastest ${noun.one} in this period` : undefined}
                />
              </td>
              <td className={cn('text-right font-mono', tone ?? 'text-text/80')}>
                {r.ms > 0 ? formatDuration(r.ms) : '–'}
              </td>
              <td className="truncate whitespace-nowrap text-right text-muted">
                {r.running ? 'running' : started.format(r.startedAt)}
              </td>
            </tr>
          );
        })}
      </tbody>
      {log.total > log.rows.length && (
        <tfoot>
          <tr>
            <td colSpan={6} className="px-2 pt-2 text-muted text-xs">
              Newest {log.rows.length} of {log.total} {noun.many}.
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}
