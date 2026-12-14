// Dashboard "run log": where you are (zone strip), this session's numbers, the runs of a period
// as a table, and the last 7 days + most run maps beside it. Fits the window: the tables scroll
// inside their cards. Live timers tick once a second while visible.
import {
  averageMapMs,
  currentMapRun,
  fastestRun,
  type SessionState,
} from '@uberexile/domain/session';
import { useLeague } from '@/core/game/main';
import { useLogTail } from '@/core/log';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Button, cn, EmptyState, Stat } from '@/shared/ui';
import { capitalize, MAP_NOUN, type MapNoun } from '../format';
import { mapRuns } from '../map-runs-store';
import { runLog } from '../run-log';
import { dashboardSettingsOwner } from '../settings';
import { formatRate, pickColumn, type TrackerData, trackerData } from '../tracker';
import { RunLogCard } from './RunLogCard';
import { MostRunCard, WeekCard } from './SideCards';
import { ZoneStrip } from './ZoneStrip';

const PERIOD_LABEL = { session: 'session', week: '7 days', league: 'league' } as const;

export function DashboardPage() {
  const session = sessionStore.useStore();
  const tail = useLogTail((s) => s.state);
  const go = useNav((s) => s.go);
  const now = useNow();
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const history = mapRuns.useStore((s) => s.value);
  const [settings] = useFeatureSettings(dashboardSettingsOwner);

  if (tail !== 'watching' && session.zone === null) {
    return (
      <EmptyState title="Waiting for Client.txt…">
        <p>The dashboard fills in as soon as the game log is being read.</p>
        <Button
          className="mt-2"
          onClick={() => go(BUILTIN_PAGES.settings, SETTINGS_SECTIONS.gameLog)}
        >
          Open Settings
        </Button>
      </EmptyState>
    );
  }

  const noun = MAP_NOUN[game];
  const data = trackerData(session, history, game, league, now);
  const period = settings.trackerPeriod;
  const weekFrom = data.perDay[0]?.dayStart ?? now;
  const log = runLog(session, history, { period, game, league, weekFrom }, now);
  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4">
      <ZoneStrip session={session} game={game} now={now} />
      <Numbers session={session} data={data} now={now} noun={noun} />
      <div className="grid min-h-0 flex-1 grid-cols-[2fr_1fr] grid-rows-[minmax(0,1fr)] gap-4">
        <RunLogCard log={log} session={session} noun={noun} />
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <WeekCard days={data.perDay} stats={pickColumn(data, 'week').stats} noun={noun} />
          <MostRunCard maps={log.mostRun} period={PERIOD_LABEL[period]} />
        </div>
      </div>
    </div>
  );
}

const light = 'border-0 bg-transparent px-1 py-0';
/** Numbers grow with the content area (the page root is the container). */
const grow = 'text-xl @5xl:text-3xl';

function Numbers({
  session,
  data,
  now,
  noun,
}: {
  session: SessionState;
  data: TrackerData;
  now: number;
  noun: MapNoun;
}) {
  const avg = averageMapMs(session, now);
  const fastest = fastestRun(session.maps, currentMapRun(session)?.startedAt ?? null);
  const Many = capitalize(noun.many);
  const ms = (v: number | null | undefined) => (v != null ? formatDuration(v) : '–');
  return (
    <div className="grid shrink-0 grid-cols-6 gap-3 px-1" title="This session">
      <Stat className={light} label={Many} valueClassName={grow} value={session.maps.length} />
      <Stat
        className={light}
        label={`${Many} / hour`}
        valueClassName={grow}
        value={formatRate(pickColumn(data, 'session').stats.mapsPerHour)}
      />
      <Stat className={light} label="Average" valueClassName={grow} value={ms(avg)} />
      <Stat
        className={light}
        label="Fastest"
        valueClassName={cn(grow, fastest && 'text-success')}
        value={ms(fastest?.activeMs)}
      />
      <Stat
        className={light}
        label="Deaths"
        value={session.deaths}
        valueClassName={cn(grow, session.deaths > 0 && 'text-danger')}
      />
      <Stat
        className={light}
        label="Level-ups"
        value={session.levelUps}
        valueClassName={cn(grow, 'text-success')}
      />
    </div>
  );
}
