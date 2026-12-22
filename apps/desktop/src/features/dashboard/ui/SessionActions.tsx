// Page header after the title: the session clock and league as the live chip, then the period
// the page compares against and starting a new session.
import { useLeague } from '@/core/game/main';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { formatClock } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Button, PageActions, PageChip, Segmented } from '@/shared/ui';
import { dashboardSettingsOwner } from '../settings';
import type { TrackerPeriod } from '../tracker';

const PERIODS: { value: TrackerPeriod; label: string }[] = [
  { value: 'session', label: 'Session' },
  { value: 'week', label: '7 days' },
  { value: 'league', label: 'League' },
];

export function SessionActions() {
  const startedAt = sessionStore.useStore((s) => s.startedAt);
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const [settings, update] = useFeatureSettings(dashboardSettingsOwner);
  const now = useNow();
  return (
    <>
      <PageChip>
        Session <b className="font-mono">{formatClock(now - startedAt)}</b> · {league}
      </PageChip>
      <PageActions
        primary={
          <Button
            title="Start a new session: clears this session's numbers and runs"
            onClick={() => sessionStore.dispatch('reset', Date.now())}
          >
            New session
          </Button>
        }
      >
        <Segmented<TrackerPeriod>
          aria-label="Compare with"
          value={settings.trackerPeriod}
          onChange={(trackerPeriod) => update({ trackerPeriod })}
          options={PERIODS}
        />
      </PageActions>
    </>
  );
}
