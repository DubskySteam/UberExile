// Page header after the title: the shown run as the live chip, This run | Past runs, and the main
// action: restarting the run in progress (a second click within a few seconds confirms it), or
// Get ready after a Hardcore death.

import { categoryLabel } from '@uberexile/domain/splits';
import { useEffect, useState } from 'react';
import { Button, HeaderTabs, PageActions, PageChip } from '@/shared/ui';
import { getReadyFor, resetLiveRun } from '../runs-store';
import type { SplitsView } from '../settings';
import { useLeagueRuns } from './use-runs';

/** How long the button waits for the confirming click. */
const CONFIRM_MS = 4_000;

export function HeaderBar() {
  const { game, league, state, entries, current, past, view, update } = useLeagueRuns();
  const shown = view === 'past' ? past : current;
  const chip = shown
    ? [`Run ${shown.number}`, shown.run.characterClass, categoryLabel(shown.run.category)]
    : [`Run ${(entries[0]?.number ?? 0) + 1}`, categoryLabel(state.category)];
  return (
    <>
      <PageChip>{[...chip, league].filter(Boolean).join(' · ')}</PageChip>
      {/* Nothing to switch between before the first run. */}
      {entries.length > 0 && (
        <HeaderTabs<SplitsView>
          aria-label="Campaign Splits view"
          value={view}
          onChange={(view) => update({ view })}
          tabs={[
            { value: 'run', label: 'This run' },
            { value: 'past', label: 'Past runs' },
          ]}
        />
      )}
      {view === 'run' && current?.live && (
        <PageActions>
          <RestartButton onRestart={() => resetLiveRun(game, league)} />
        </PageActions>
      )}
      {view === 'run' && current?.run.diedAt != null && (
        <PageActions>
          <Button
            variant="primary"
            className="h-[30px]"
            onClick={() => getReadyFor(game, league, state.category)}
          >
            Get ready
          </Button>
        </PageActions>
      )}
    </>
  );
}

function RestartButton({ onRestart }: { onRestart(): void }) {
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
      title="Drops this run; the clock starts again with your next new character"
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onRestart();
      }}
    >
      {armed ? 'Click again to restart' : 'Restart run'}
    </Button>
  );
}
