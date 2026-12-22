// Dashboard, pick-and-read layout: the answer card (where you are, the live map against its pace,
// this session's numbers), the last 7 days and the most run maps under it, and the runs of the
// chosen period as a full-height rail on the right. Fits the window: lists scroll inside their
// cards. Live timers tick once a second while visible.
import { useLeague } from '@/core/game/main';
import { useLogTail } from '@/core/log';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { useNow } from '@/shared/lib/use-now';
import { RailLayout } from '@/shared/ui';
import { MAP_NOUN } from '../format';
import { mapRuns } from '../map-runs-store';
import { runLog } from '../run-log';
import { dashboardSettingsOwner } from '../settings';
import { pickColumn, trackerData } from '../tracker';
import { RunLogCard } from './RunLogCard';
import { MostRunCard, WeekCard } from './SideCards';
import { ZoneAnswer } from './ZoneAnswer';

export function DashboardPage() {
  const session = sessionStore.useStore();
  const tail = useLogTail((s) => s.state);
  const go = useNav((s) => s.go);
  const now = useNow();
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const history = mapRuns.useStore((s) => s.value);
  const [settings] = useFeatureSettings(dashboardSettingsOwner);

  const waiting = tail !== 'watching' && session.zone === null;
  const noun = MAP_NOUN[game];
  const data = trackerData(session, history, game, league, now);
  const period = settings.trackerPeriod;
  const weekFrom = data.perDay[0]?.dayStart ?? now;
  const log = runLog(session, history, { period, game, league, weekFrom }, now);
  return (
    <RailLayout
      side="right"
      rail={<RunLogCard log={log} session={session} noun={noun} period={period} />}
    >
      <ZoneAnswer
        session={session}
        game={game}
        now={now}
        log={log}
        period={period}
        noun={noun}
        perHour={pickColumn(data, 'session').stats.mapsPerHour}
        onOpenSettings={
          waiting ? () => go(BUILTIN_PAGES.settings, SETTINGS_SECTIONS.gameLog) : undefined
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-4">
        <WeekCard days={data.perDay} stats={pickColumn(data, 'week').stats} noun={noun} />
        <MostRunCard maps={log.mostRun} total={log.total} period={period} noun={noun} />
      </div>
    </RailLayout>
  );
}
