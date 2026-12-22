// The runs of the game and league in use, shared by the page and its header.
import type { GameId } from '@uberexile/domain';
import { useMemo } from 'react';
import { useLeague } from '@/core/game/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { leagueSplits, splitsStore } from '../runs-store';
import { splitsSettingsOwner } from '../settings';
import { listRuns, type RunEntry } from '../view';

export function useLeagueRuns() {
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const state = splitsStore.useStore((s) => leagueSplits(s.value, game, league));
  const entries = useMemo(() => listRuns(state), [state]);
  const [settings, update] = useFeatureSettings(splitsSettingsOwner);
  // Past runs: finished ones and Hardcore runs that died.
  const ended = entries.filter((e) => e.run.finishedAt !== null || e.run.diedAt !== null);
  const past = ended.find((e) => e.run.startedAt === settings.pastRun) ?? ended[0] ?? null;
  // This run: the live one; after a Hardcore death the run that died, until Get ready; else
  // none, and the page waits for the next one.
  const died = state.held ? (entries.find((e) => e.run.diedAt !== null) ?? null) : null;
  const current: RunEntry | null = entries.find((e) => e.live) ?? died;
  // Before the first run there are no past runs to switch to.
  const view = entries.length === 0 ? 'run' : settings.view;
  return { game, league, state, entries, ended, current, past, view, settings, update };
}
