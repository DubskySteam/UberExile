// Page header after the title: the shown run as the live chip, This run | Past runs, and
// resetting the run in progress (a second click within a few seconds confirms it).
import { useEffect, useState } from 'react';
import { Button, HeaderTabs, PageActions, PageChip } from '@/shared/ui';
import { resetLiveRun } from '../runs-store';
import type { SplitsView } from '../settings';
import type { RunEntry } from '../view';
import { useLeagueRuns } from './use-runs';

/** How long the button waits for the confirming click. */
const CONFIRM_MS = 4_000;

export function HeaderBar() {
  const { game, league, current, past, settings, update } = useLeagueRuns();
  // Nothing to switch between before the first run.
  if (!current) return null;
  const shown = settings.view === 'past' ? past : current;
  return (
    <>
      {shown && <RunChip entry={shown} league={league} />}
      <HeaderTabs<SplitsView>
        aria-label="Campaign Splits view"
        value={settings.view}
        onChange={(view) => update({ view })}
        tabs={[
          { value: 'run', label: 'This run' },
          { value: 'past', label: 'Past runs' },
        ]}
      />
      {settings.view === 'run' && current.live && (
        <PageActions>
          <ResetButton onReset={() => resetLiveRun(game, league)} />
        </PageActions>
      )}
    </>
  );
}

function RunChip({ entry, league }: { entry: RunEntry; league: string }) {
  const parts = [`Run ${entry.number}`, entry.run.characterClass, league].filter(Boolean);
  return <PageChip>{parts.join(' · ')}</PageChip>;
}

function ResetButton({ onReset }: { onReset(): void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      variant={armed ? 'danger' : 'ghost'}
      className="h-[30px]"
      title="Drops this run; the next new character starts a new one"
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onReset();
      }}
    >
      {armed ? 'Click again to reset' : 'Reset run'}
    </Button>
  );
}
