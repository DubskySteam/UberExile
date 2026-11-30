import { readFileSync } from 'node:fs';
import type { FetchLike } from '@uberexile/domain/net';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// `data` = settings.json keys, `files` = app data files (file → key → value).
const disk = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  files: {} as Record<string, Record<string, unknown>>,
}));

vi.mock('@/core/net/main', () => ({ httpFetch: async () => ({ ok: false, status: 599 }) }));
vi.mock('@/core/ipc', () => ({ errorMessage: (e: unknown) => String(e) }));
vi.mock('@/core/storage', () => ({
  SETTINGS_KEYS: { app: 'app', features: 'features', leagueCache: 'leagueCache' },
  openSettingsDisk: async () => {},
  readSettingsKey: async (k: string) => disk.data[k],
  writeSettingsKey: async (k: string, v: unknown) => {
    disk.data[k] = structuredClone(v);
  },
  readDataKey: async (file: string, k: string) => disk.files[file]?.[k],
  writeDataKey: async (file: string, k: string, v: unknown) => {
    disk.files[file] = { ...disk.files[file], [k]: structuredClone(v) };
  },
}));

const { useSettings, DEFAULT_APP_SETTINGS } = await import('@/core/settings');
const {
  getLeague,
  LEAGUES_CACHE_FILE,
  leaguesOf,
  parseLeagueCache,
  refreshLeagues,
  setLeague,
  startLeagueSync,
  useLeagues,
} = await import('./leagues');

const DAY = 24 * 60 * 60 * 1000;
const body = (...ids: string[]) => ({ result: ids.map((id) => ({ id, realm: 'pc', text: id })) });

function fakeFetch(json: unknown, status = 200) {
  const urls: string[] = [];
  const fetch: FetchLike = async (url) => {
    urls.push(url);
    return {
      ok: status === 200,
      status,
      headers: { get: () => null },
      json: async () => json,
      text: async () => '',
    };
  };
  return { fetch, urls };
}

let now = 10 * DAY;
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  disk.data = {};
  disk.files = {};
  now = 10 * DAY;
  useSettings.setState({ settings: DEFAULT_APP_SETTINGS });
  useLeagues.setState({ lists: {}, loading: {}, errors: {} });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('league sync', () => {
  it('fetches, caches in the cache file and defaults to the temporary softcore league', async () => {
    const { fetch } = fakeFetch(body('Hardcore Covens', 'Covens', 'Standard'));
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    expect(getLeague('poe1')).toBe('Covens');
    expect(parseLeagueCache(disk.files[LEAGUES_CACHE_FILE]?.leagues).poe1?.fetchedAt).toBe(now);
    expect(disk.data.leagueCache).toBeUndefined();
  });

  it('works offline with the last known list and keeps it after a failed refresh', async () => {
    disk.data.leagueCache = {
      poe1: { leagues: [{ id: 'Covens', text: 'Covens' }], fetchedAt: now - 2 * DAY },
    };
    const { fetch, urls } = fakeFetch(null, 503);
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    expect(urls).toHaveLength(1); // stale → tried
    expect(getLeague('poe1')).toBe('Covens');
    expect(useLeagues.getState().errors.poe1).toMatch('503');
  });

  it('skips the request while the cache is fresh, unless forced', async () => {
    disk.data.leagueCache = {
      poe1: { leagues: [{ id: 'Covens', text: 'Covens' }], fetchedAt: now - 1000 },
    };
    const { fetch, urls } = fakeFetch(body('Keepers', 'Standard'));
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    expect(urls).toHaveLength(0);
    await refreshLeagues('poe1', true);
    expect(getLeague('poe1')).toBe('Keepers');
  });

  it('persists the choice per game and falls back when it ends', async () => {
    const { fetch } = fakeFetch(body('Covens', 'Hardcore', 'Standard'));
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    await setLeague('poe1', 'Hardcore');
    expect(useSettings.getState().settings.leagues).toEqual({ poe1: 'Hardcore', poe2: null });
    expect(getLeague('poe1')).toBe('Hardcore');
    expect(getLeague('poe2')).toBe('Standard'); // no list known for poe2
    useLeagues.setState({
      lists: { poe1: { leagues: [{ id: 'Keepers', text: 'Keepers' }], fetchedAt: now } },
    });
    expect(getLeague('poe1')).toBe('Keepers');
    await setLeague('poe1', null);
    expect(useSettings.getState().settings.leagues.poe1).toBeNull();
  });

  it('refreshes the new game on game change, once for parallel calls', async () => {
    const { fetch, urls } = fakeFetch({
      result: [{ id: 'Runes of Aldur', realm: 'poe2', text: 'Runes of Aldur' }],
    });
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    urls.length = 0;
    await useSettings.getState().update({ game: 'poe2' });
    void refreshLeagues('poe2');
    await flush();
    expect(urls).toEqual(['https://www.pathofexile.com/api/trade2/data/leagues']);
    expect(getLeague('poe2')).toBe('Runes of Aldur');
  });

  it('drops malformed cache entries', () => {
    expect(parseLeagueCache({ poe1: { leagues: [], fetchedAt: 1 }, poe2: 'x' })).toEqual({});
    expect(parseLeagueCache(null)).toEqual({});
  });
});

describe('league cache from 0.6.x', () => {
  it('uses the cache a real 0.6.0 install kept in settings.json', async () => {
    const real = JSON.parse(
      readFileSync(
        new URL('../settings/fixtures/rec-settings-0.6.0.json', import.meta.url),
        'utf8',
      ),
    );
    disk.data.leagueCache = real.leagueCache;
    now = real.leagueCache.poe1.fetchedAt + 1000;
    const { fetch, urls } = fakeFetch(body('Keepers'));
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    expect(urls).toHaveLength(0); // still fresh, so no request
    expect(leaguesOf('poe1').map((l) => l.id)).toContain('Hardcore Covens');
  });

  it('prefers the cache file per game and leaves the old key alone', async () => {
    const entry = (id: string) => ({ leagues: [{ id, text: id }], fetchedAt: now - 1000 });
    disk.data.leagueCache = { poe1: entry('Old'), poe2: entry('Old2') };
    disk.files[LEAGUES_CACHE_FILE] = { leagues: { poe1: entry('New') } };
    const { fetch } = fakeFetch(body('Fetched'));
    await startLeagueSync({ fetch, now: () => now });
    await flush();
    expect(leaguesOf('poe1')[0]?.id).toBe('New');
    expect(leaguesOf('poe2')[0]?.id).toBe('Old2');
    await refreshLeagues('poe1', true);
    expect(disk.data.leagueCache).toEqual({ poe1: entry('Old'), poe2: entry('Old2') });
  });
});
