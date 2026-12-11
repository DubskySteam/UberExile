// Dashboard ("hero + panels"): hero strip (character, zone, session), a light row
// of four numbers, then the map tracker and the activity list side by side. Fits the window:
// the lists scroll inside their cards. Live timers tick once a second while visible.
import { averageMapMs, type SessionState } from '@uberexile/domain/session';
import { useLeague } from '@/core/game/main';
import { useLogTail } from '@/core/log';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { sessionStore } from '@/core/session/main';
import { useSettings } from '@/core/settings';
import { formatDuration } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Button, cn, EmptyState, Stat } from '@/shared/ui';
import { mapRuns } from '../map-runs-store';
import { formatRate, pickColumn, type TrackerData, trackerData } from '../tracker';
import { ActivityCard } from './ActivityCard';
import { Hero } from './Hero';
import { MapTracker } from './MapTracker';

export function DashboardPage() {
  const session = sessionStore.useStore();
  const tail = useLogTail((s) => s.state);
  const go = useNav((s) => s.go);
  const now = useNow();
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const history = mapRuns.useStore((s) => s.value);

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

  const data = trackerData(session, history, game, league, now);
  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4">
      <Hero session={session} game={game} now={now} />
      <Numbers session={session} data={data} now={now} />
      <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] grid-rows-[minmax(0,1fr)] gap-4">
        <MapTracker data={data} league={league} />
        <ActivityCard session={session} now={now} />
      </div>
    </div>
  );
}

const light = 'border-0 bg-transparent px-1 py-0';
/** Numbers grow with the content area (the page root is the container). */
const grow = '@5xl:text-4xl';

function Numbers({
  session,
  data,
  now,
}: {
  session: SessionState;
  data: TrackerData;
  now: number;
}) {
  const avg = averageMapMs(session, now);
  return (
    <div className="grid shrink-0 grid-cols-4 gap-4 px-1">
      <Stat
        className={light}
        label="Maps"
        valueClassName={grow}
        value={session.maps.length}
        extra={avg !== null ? `avg ${formatDuration(avg)}` : undefined}
      />
      <Stat
        className={light}
        label="Maps / hour"
        valueClassName={grow}
        value={formatRate(pickColumn(data, 'session').stats.mapsPerHour)}
        extra="this session"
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
