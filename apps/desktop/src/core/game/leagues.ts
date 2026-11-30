// Trade league selection. The list per game comes from the trade API, is cached on disk for
// 24 h (leagues-cache.json) and is kept when offline. 0.6.x kept the cache in settings.json under
// `leagueCache`; that key is still read for games the new file doesn't have yet, and left as is. The choice lives in
// `settings.leagues[game]` (null = auto: current temporary softcore league, else Standard).

import { GAME_IDS, type GameId } from '@uberexile/domain';
import {
  fetchTradeLeagues,
  isLeagueCacheFresh,
  resolveLeague,
  type TradeLeague,
} from '@uberexile/domain/market';
import type { FetchLike } from '@uberexile/domain/net';
import { z } from 'zod';
import { create } from 'zustand';
import { errorMessage } from '@/core/ipc';
import { httpFetch } from '@/core/net/main';
import { useSettings } from '@/core/settings';
import { readDataKey, readSettingsKey, SETTINGS_KEYS, writeDataKey } from '@/core/storage';

/** The cache file and its key. Both frozen once shipped. */
export const LEAGUES_CACHE_FILE = 'leagues-cache.json';
const CACHE_KEY = 'leagues';

const entrySchema = z.object({
  leagues: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(1),
  fetchedAt: z.number(),
});
type LeagueCacheEntry = z.infer<typeof entrySchema>;
type PerGame<T> = Partial<Record<GameId, T>>;

interface LeagueState {
  lists: PerGame<LeagueCacheEntry>;
  loading: PerGame<boolean>;
  /** Last refresh error per game (the cached list stays usable). */
  errors: PerGame<string>;
}

export const useLeagues = create<LeagueState>(() => ({ lists: {}, loading: {}, errors: {} }));

/** Disk value → valid entries; anything malformed is dropped per game. */
export function parseLeagueCache(raw: unknown): PerGame<LeagueCacheEntry> {
  const out: PerGame<LeagueCacheEntry> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const g of GAME_IDS) {
    const parsed = entrySchema.safeParse((raw as Record<string, unknown>)[g]);
    if (parsed.success) out[g] = parsed.data;
  }
  return out;
}

interface Deps {
  fetch: FetchLike;
  now(): number;
}
let deps: Deps = { fetch: httpFetch, now: () => Date.now() };
const inFlight = new Map<GameId, Promise<void>>();

/** Fetches the list unless the cache is fresh (or `force`). Never throws. */
export function refreshLeagues(game: GameId, force = false): Promise<void> {
  const cached = useLeagues.getState().lists[game];
  if (!force && cached && isLeagueCacheFresh(cached.fetchedAt, deps.now())) {
    return Promise.resolve();
  }
  const pending = inFlight.get(game);
  if (pending) return pending;
  const run = (async () => {
    patch(game, { loading: true });
    try {
      const leagues = await fetchTradeLeagues(deps.fetch, game);
      const entry = { leagues, fetchedAt: deps.now() };
      useLeagues.setState((s) => ({ lists: { ...s.lists, [game]: entry } }));
      patch(game, { loading: false, error: undefined });
      // A failed cache write must not show as a failed fetch; the in-memory list is fine.
      await writeDataKey(LEAGUES_CACHE_FILE, CACHE_KEY, useLeagues.getState().lists).catch(
        (e: unknown) => console.error(`leagues cache write: ${errorMessage(e)}`),
      );
    } catch (e) {
      console.error(`leagues (${game}): ${errorMessage(e)}`);
      patch(game, { loading: false, error: errorMessage(e) });
    } finally {
      inFlight.delete(game);
    }
  })();
  inFlight.set(game, run);
  return run;
}

function patch(game: GameId, p: { loading: boolean; error?: string | undefined }): void {
  useLeagues.setState((s) => {
    const errors = { ...s.errors };
    if ('error' in p) {
      if (p.error === undefined) delete errors[game];
      else errors[game] = p.error;
    }
    return { loading: { ...s.loading, [game]: p.loading }, errors };
  });
}

/** The cached lists: the cache file first, the 0.6.x settings key for games it lacks. */
export async function loadLeagueCache(): Promise<PerGame<LeagueCacheEntry>> {
  const current = parseLeagueCache(await readDataKey(LEAGUES_CACHE_FILE, CACHE_KEY));
  const old = parseLeagueCache(await readSettingsKey(SETTINGS_KEYS.leagueCache));
  return { ...old, ...current };
}

/** Main window only, after `loadSettings()`. Loads the cache, refreshes the current game. */
export async function startLeagueSync(overrides?: Partial<Deps>): Promise<() => void> {
  deps = { ...deps, ...overrides };
  useLeagues.setState({ lists: await loadLeagueCache() });
  void refreshLeagues(useSettings.getState().settings.game);
  return useSettings.subscribe((s, prev) => {
    if (s.settings.game !== prev.settings.game) void refreshLeagues(s.settings.game);
  });
}

export function leaguesOf(game: GameId): readonly TradeLeague[] {
  return useLeagues.getState().lists[game]?.leagues ?? [];
}

/** Effective league for `game` (non-React). */
export function getLeague(game: GameId): string {
  return resolveLeague(useSettings.getState().settings.leagues[game], leaguesOf(game));
}

/** Effective league for `game`; re-renders on choice or list changes. */
export function useLeague(game: GameId): string {
  const selected = useSettings((s) => s.settings.leagues[game]);
  const list = useLeagues((s) => s.lists[game]?.leagues);
  return resolveLeague(selected, list ?? []);
}

/** null = back to auto. */
export function setLeague(game: GameId, league: string | null): Promise<void> {
  const { settings, update } = useSettings.getState();
  return update({ leagues: { ...settings.leagues, [game]: league } });
}
