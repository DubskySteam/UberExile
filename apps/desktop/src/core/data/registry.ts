// League data that features own (trade history, map runs, campaign runs), listed and deleted per
// league by Settings → Data. Features can't be imported from the shell, so they register here.
import type { GameId } from '@uberexile/domain';
import type { LeagueCount } from '@uberexile/domain/session';
import { create } from 'zustand';

export type LeagueDataKind = 'runs' | 'trades' | 'splits';

export interface LeagueDataSource {
  kind: LeagueDataKind;
  /** Entries per league of `game`, most recent first. */
  leagues(game: GameId): LeagueCount[];
  /** All stored entries, every game. */
  total(): number;
  /** Removes the entries of `leagues` in `game`; saved like any other change. */
  drop(game: GameId, leagues: readonly string[]): void;
}

interface Registry {
  sources: Partial<Record<LeagueDataKind, LeagueDataSource>>;
}

export const useLeagueData = create<Registry>(() => ({ sources: {} }));

/** Registers a feature's league data until the disposer runs. */
export function registerLeagueData(source: LeagueDataSource): () => void {
  useLeagueData.setState((s) => ({ sources: { ...s.sources, [source.kind]: source } }));
  return () =>
    useLeagueData.setState((s) => {
      if (s.sources[source.kind] !== source) return s;
      const { [source.kind]: _gone, ...rest } = s.sources;
      return { sources: rest };
    });
}
