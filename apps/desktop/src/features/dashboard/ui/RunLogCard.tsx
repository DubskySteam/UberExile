// The rail at full height: the runs of the chosen period (newest first, each against its map's
// average) with the fastest and slowest underneath, or the zones just left. Scrolls inside.
import type { SessionState } from '@uberexile/domain/session';
import type { ReactNode } from 'react';
import { useFeatureSettings } from '@/core/settings';
import { formatClock } from '@/shared/lib/time';
import { cn, ListRail } from '@/shared/ui';
import { formatDelta, type MapNoun } from '../format';
import type { RunLog, RunPick } from '../run-log';
import { dashboardSettingsOwner } from '../settings';
import type { TrackerPeriod } from '../tracker';
import { ZonesList } from './ZonesList';

/** After the run count in the rail's header. */
const COUNT_SCOPE: Record<TrackerPeriod, string> = {
  session: 'this session',
  week: 'in 7 days',
  league: 'this league',
};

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
  period: TrackerPeriod;
}

export function RunLogCard({ log, session, noun, period }: Props) {
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const runs = settings.activityTab === 'runs';
  return (
    <ListRail
      aria-label={runs ? noun.runs : 'Zones'}
      title={
        <span className="flex gap-3">
          <ViewTab on={runs} onClick={() => update({ activityTab: 'runs' })}>
            {noun.runs}
          </ViewTab>
          <ViewTab on={!runs} onClick={() => update({ activityTab: 'zones' })}>
            Zones
          </ViewTab>
        </span>
      }
      actions={
        runs && (
          <span className="text-xs whitespace-nowrap text-muted">
            {log.total} {COUNT_SCOPE[period]}
          </span>
        )
      }
      footer={runs && (log.fastest || log.slowest) && <Picks log={log} />}
    >
      {!runs ? (
        <ZonesList session={session} />
      ) : log.rows.length === 0 ? (
        <p className="text-sm text-muted">No {noun.many} in this period yet.</p>
      ) : (
        <RunTable log={log} noun={noun} session={period === 'session'} />
      )}
    </ListRail>
  );
}

/** Runs | Zones, drawn as the rail's title. */
function ViewTab({ on, onClick, children }: { on: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('uppercase', on ? 'text-accent' : 'text-muted hover:text-text')}
    >
      {children}
    </button>
  );
}

const th =
  'sticky top-0 border-b border-border/60 bg-panel pb-1.5 text-[11px] font-normal tracking-[0.08em] text-muted uppercase';

function RunTable({ log, noun, session }: { log: RunLog; noun: MapNoun; session: boolean }) {
  const started = session ? time : dayTime;
  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
      <colgroup>
        <col />
        <col className="w-[52px]" />
        <col className="w-[58px]" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={cn(th, 'text-left')}>
            {noun.one}
          </th>
          <th scope="col" className={cn(th, 'text-right')}>
            Time
          </th>
          <th scope="col" className={cn(th, 'text-right')}>
            Vs avg
          </th>
        </tr>
      </thead>
      <tbody>
        {log.rows.map((r) => {
          const lvl = r.areaLevel !== null ? ` · area level ${r.areaLevel}` : '';
          const when = r.running ? 'running' : `started ${started.format(r.startedAt)}`;
          return (
            <tr
              key={r.startedAt}
              title={`${r.index}. ${r.name}${lvl} · ${when}`}
              className={cn(
                'h-[33px] [&>td]:border-b [&>td]:border-border/40',
                r.running && 'bg-linear-to-r from-accent/15 to-transparent to-80%',
              )}
            >
              <td className={cn('truncate', r.running && 'font-semibold text-accent-strong')}>
                {r.name}
                {r.running && ' · now'}
                {r.deaths > 0 && (
                  <span className="text-xs font-normal text-danger">
                    {' '}
                    · {r.deaths === 1 ? 'died' : `died ×${r.deaths}`}
                  </span>
                )}
              </td>
              <td
                className={cn(
                  'text-right font-mono font-semibold',
                  r.running && 'text-accent-strong',
                )}
              >
                {r.ms > 0 ? formatClock(r.ms) : '–'}
              </td>
              <td
                className={cn(
                  'text-right font-mono text-xs',
                  r.vsAvgMs === null || Math.abs(r.vsAvgMs) < 1000
                    ? 'text-muted'
                    : r.vsAvgMs < 0
                      ? 'text-success'
                      : 'text-danger',
                )}
              >
                {r.running ? '…' : r.vsAvgMs !== null ? formatDelta(r.vsAvgMs) : '–'}
              </td>
            </tr>
          );
        })}
      </tbody>
      {log.total > log.rows.length && (
        <tfoot>
          <tr>
            <td colSpan={3} className="pt-2 text-xs text-muted">
              Newest {log.rows.length} of {log.total} {noun.many}.
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

function Picks({ log }: { log: RunLog }) {
  return (
    <div className="flex w-full flex-col gap-1.5 rounded-[9px] border border-dashed border-border px-3 py-2.5 text-[13px] text-muted">
      {log.fastest && <Pick label="Fastest" run={log.fastest} tone="text-success" />}
      {log.slowest && <Pick label="Slowest" run={log.slowest} tone="text-danger" />}
    </div>
  );
}

function Pick({ label, run, tone }: { label: string; run: RunPick; tone: string }) {
  return (
    <div className="flex h-[22px] items-center gap-2.5">
      <span>{label}</span>
      <b className="ml-auto min-w-0 truncate text-right font-semibold text-text">
        {run.name} <span className={cn('font-mono', tone)}>{formatClock(run.ms)}</span>
      </b>
    </div>
  );
}
