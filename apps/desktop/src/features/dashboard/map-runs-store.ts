// Map runs + play spans for the map tracker. Main window only; persisted in map-history.json
// under `history` (both frozen). The logic lives in @uberexile/domain/session.
import type { GameId } from '@uberexile/domain';
import {
  changedMapRuns,
  dropRunLeagues,
  EMPTY_MAP_HISTORY,
  type MapHistory,
  pruneHistory,
  runLeagues,
  type SessionState,
  sanitizeMapHistory,
  touchSpan,
  upsertRun,
} from '@uberexile/domain/session';
import type { LeagueDataSource } from '@/core/data/main';
import type { FeatureContext } from '@/core/feature';
import { createPersistedStore, type PersistedStore, type PersistIo } from '@/core/storage';

export const MAP_RUNS_FILE = 'map-history.json';
export const MAP_RUNS_KEY = 'history';

export type MapRunsStore = PersistedStore<MapHistory>;

export function createMapRunsStore(
  now: () => number = Date.now,
  io?: PersistIo<MapHistory>,
): MapRunsStore {
  return createPersistedStore<MapHistory>({
    file: MAP_RUNS_FILE,
    key: MAP_RUNS_KEY,
    initial: EMPTY_MAP_HISTORY,
    sanitize: (raw) => pruneHistory(sanitizeMapHistory(raw), now()),
    // Activity recorded before the file was read is merged in, not lost.
    merge: (loaded, early) => {
      let runs = loaded.runs;
      for (const r of early.runs) runs = upsertRun(runs, r);
      return pruneHistory({ runs, spans: [...loaded.spans, ...early.spans] }, now());
    },
    io,
  });
}

/** The app's map runs; the page reads `mapRuns.useStore`. */
export const mapRuns = createMapRunsStore();

export interface MapRunsDeps {
  /** Calls `listener(next, prev)` on every session change. Returns a disposer. */
  onSessionChange(listener: (s: SessionState, prev: SessionState) => void): () => void;
  getLeague(game: GameId): string;
  now(): number;
}

/** Loads the history, then upserts map runs and extends play spans on session changes. */
export function activateMapRuns(
  ctx: Pick<FeatureContext, 'getGame'>,
  deps: MapRunsDeps,
  store: MapRunsStore = mapRuns,
): () => void {
  const stopStore = store.start();
  const unsubscribe = deps.onSessionChange((s, prev) => {
    // A reset is not play activity.
    if (s.startedAt !== prev.startedAt) return;
    const game = ctx.getGame();
    const league = deps.getLeague(game);
    const now = deps.now();
    store.update((h) => {
      let runs = h.runs;
      for (const m of changedMapRuns(prev, s)) {
        const { seed: _seed, ...run } = m;
        const character = s.character ? { character: s.character } : {};
        runs = upsertRun(runs, { ...run, game, league, ...character });
      }
      return { runs, spans: touchSpan(h.spans, game, league, now) };
    });
  });
  return () => {
    unsubscribe();
    stopStore();
  };
}

/** The map history as league data for Settings → Data (list and delete per league). */
export function mapRunsLeagueData(store: MapRunsStore): LeagueDataSource {
  const history = () => store.useStore.getState().value;
  return {
    kind: 'runs',
    leagues: (game) => runLeagues(history(), game),
    total: () => history().runs.length,
    drop: (game, leagues) => store.update((prev) => dropRunLeagues(prev, game, leagues)),
  };
}
