// Page header after the title: the shown run as the live chip, This run | Past runs, and the
// actions: Restart run and Stop run for the run in progress (a second click within a few seconds
// confirms each), or Get ready once a run ended.

import { categoryLabel } from '@uberexile/domain/splits';
import { useEffect, useState } from 'react';
import { Button, HeaderTabs, PageActions, PageChip } from '@/shared/ui';
import { getReadyFor, restartLiveRun, stopLiveRun } from '../runs-store';
import type { SplitsView } from '../settings';
import { useLeagueRuns } from './use-runs';

/** How long a button waits for the confirming click. */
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
          <ConfirmButton
            label="Restart run"
            confirm="Click again to restart"
            title="Drops this run; the clock starts again with your next new character"
            onConfirm={() => restartLiveRun(game, league)}
          />
          <ConfirmButton
            label="Stop run"
            confirm="Click again to stop"
            title="Drops this run; nothing is timed until you press Get ready"
            onConfirm={() => stopLiveRun(game, league)}
          />
        </PageActions>
      )}
      {view === 'run' && current && !current.live && (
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

function ConfirmButton({
  label,
  confirm,
  title,
  onConfirm,
}: {
  label: string;
  /** Shown after the first click, until the second or a few seconds later. */
  confirm: string;
  title: string;
  onConfirm(): void;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), CONFIRM_MS);
    return () => clearTimeout(t);
  }, [asking]);
  return (
    <Button
      variant={asking ? 'danger' : 'ghost'}
      className="h-[30px]"
      title={title}
      onClick={() => {
        if (!asking) return setAsking(true);
        setAsking(false);
        onConfirm();
      }}
    >
      {asking ? confirm : label}
    </Button>
  );
}
