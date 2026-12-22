// The runs of the game and league in use, shared by the page and its header.
import type { GameId } from '@uberexile/domain';
import { useMemo } from 'react';
import { useLeague } from '@/core/game/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { leagueSplits, splitsStore } from '../runs-store';
import { splitsSettingsOwner } from '../settings';
import { listRuns, type RunEntry } from '../view';

/** Where a new character starts, and so a run. */
export const START_ZONE: Record<GameId, string> = {
  poe1: 'The Twilight Strand',
  poe2: 'The Riverbank',
};

/** Where the campaign ends, and so a run. */
export const END_ZONE: Record<GameId, string> = {
  poe1: 'Karui Shores',
  poe2: 'The Ziggurat Refuge',
};

export function useLeagueRuns() {
  const game = useSettings((s) => s.settings.game);
  const league = useLeague(game);
  const state = splitsStore.useStore((s) => leagueSplits(s.value, game, league));
  const entries = useMemo(() => listRuns(state), [state]);
  const [settings, update] = useFeatureSettings(splitsSettingsOwner);
  const finished = entries.filter((e) => e.run.finishedAt !== null);
  const past = finished.find((e) => e.run.startedAt === settings.pastRun) ?? finished[0] ?? null;
  // This run: the live one, else the newest.
  const current: RunEntry | null = entries.find((e) => e.live) ?? entries[0] ?? null;
  return { game, league, state, entries, finished, current, past, settings, update };
}
