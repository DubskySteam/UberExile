import type { GameId } from '@uberexile/domain';
import { createSplits, getReady, SOFTCORE_TRADE } from '@uberexile/domain/splits';
import { describe, expect, it, vi } from 'vitest';
import {
  activateSplits,
  createSplitsStore,
  getReadyFor,
  type LeagueSplits,
  leagueSplits,
  pickCategoryFor,
  restartLiveRun,
  sanitizeSplitsFile,
  splitsLeagueData,
  stopLiveRun,
} from './runs-store';

const line = (time: string, message: string) =>
  `2026/01/10 ${time} 1000 a1b2c3d4 [INFO Client 4242] ${message}`;
const area = (time: string, id: string) =>
  line(time, `Generating level 1 area "${id}" with seed 7`).replace('[INFO', '[DEBUG');
const START = [area('18:00:00', '1_1_1'), line('18:01:00', ': Exile (Witch) is now level 2')];
const ready = (game: GameId, league = 'Keepers'): LeagueSplits => ({
  game,
  league,
  state: getReady(createSplits(), SOFTCORE_TRADE),
});

function setup(saved: unknown = [ready('poe1'), ready('poe2')], league = 'Keepers') {
  let resolveRead: (v: unknown) => void = () => {};
  const io = {
    read: vi.fn(() => new Promise<unknown>((r) => (resolveRead = r))),
    write: vi.fn(async (_: LeagueSplits[]) => {}),
  };
  const store = createSplitsStore(io);
  let feed: (lines: readonly string[]) => void = () => {};
  let game: GameId = 'poe1';
  let close: (game: GameId, at: number) => void = () => {};
  const ctx = {
    getGame: () => game,
    onLogLines: (h: (lines: readonly string[]) => void) => {
      feed = h;
      return () => {
        feed = () => {};
      };
    },
  };
  const deps = {
    getLeague: () => league,
    onGameClosed: (h: typeof close) => {
      close = h;
      return () => {
        close = () => {};
      };
    },
  };
  const stop = activateSplits(ctx, deps, store);
  return {
    store,
    stop,
    feed: (lines: readonly string[]) => feed(lines),
    close: (g: GameId, at: number) => close(g, at),
    load: async () => {
      resolveRead(saved);
      await Promise.resolve();
      await Promise.resolve();
    },
    setGame: (g: GameId) => {
      game = g;
    },
    state: (g: GameId = 'poe1', l = league) => leagueSplits(store.useStore.getState().value, g, l),
  };
}

describe('campaign splits store', () => {
  it('keeps lines that arrive while the file loads, then times them', async () => {
    const s = setup();
    s.feed(START);
    expect(s.state().live).toBeNull();
    await s.load();
    expect(s.state().live).toMatchObject({ character: 'Exile', activeMs: 60_000 });
    s.stop();
  });

  it('times lines from before the load under the game they were logged in', async () => {
    const s = setup();
    s.feed(START);
    s.setGame('poe2');
    await s.load();
    expect(s.state('poe1').live?.character).toBe('Exile');
    expect(s.state('poe2').live).toBeNull();
    s.stop();
  });

  it('times each game and league on its own', async () => {
    const s = setup();
    await s.load();
    s.feed(START);
    s.setGame('poe2');
    s.feed([area('18:02:00', 'G1_1')]);
    expect(s.state('poe1').live?.character).toBe('Exile');
    expect(s.state('poe2').live?.splits).toEqual([]);
    expect(s.store.useStore.getState().value.map((e) => e.game)).toEqual(['poe1', 'poe2']);
    s.stop();
  });

  it('drops the live run of one league on restart, and lists the runs per league', async () => {
    const s = setup();
    await s.load();
    s.feed(START);
    const data = splitsLeagueData(s.store);
    expect(data.leagues('poe1')).toEqual([
      { league: 'Keepers', count: 1, lastAt: expect.any(Number) },
    ]);
    restartLiveRun('poe1', 'Keepers', s.store);
    expect([s.state().live, s.state().armed]).toEqual([null, true]);
    expect(data.total()).toBe(0);
    s.stop();
  });

  it('times nothing before Get ready; Stop run and a new category call it off', async () => {
    const s = setup([]);
    await s.load();
    s.feed(START);
    expect(s.state().live).toBeNull();
    const hc = { hardcore: true, ssf: false };
    pickCategoryFor('poe1', 'Keepers', hc, s.store);
    expect([s.state().category, s.state().armed]).toEqual([hc, false]);
    getReadyFor('poe1', 'Keepers', hc, s.store);
    s.feed([area('18:10:00', '1_1_1').replace('seed 7', 'seed 8')]);
    expect(s.state().live?.category).toEqual(hc);
    stopLiveRun('poe1', 'Keepers', s.store);
    expect([s.state().live, s.state().armed]).toEqual([null, false]);
    s.stop();
  });

  it('stands the clock from the load and when the game closes, until the next zone', async () => {
    const s = setup();
    await s.load();
    expect([s.state('poe1').paused, s.state('poe2').paused]).toEqual([true, true]);
    s.feed(START);
    s.close('poe1', new Date(2026, 0, 10, 18, 4).getTime());
    expect([s.state().paused, s.state().live?.activeMs]).toEqual([true, 240_000]);
    s.feed([line('18:30:00', ': Exile has been slain.'), area('18:31:00', '1_1_2')]);
    expect([s.state().paused, s.state().live?.activeMs]).toEqual([false, 240_000]);
    s.stop();
  });

  it('reads back what it wrote, and drops entries that do not read', () => {
    const category = { hardcore: false, ssf: false };
    const good = {
      game: 'poe1',
      league: 'Keepers',
      state: {
        live: null,
        runs: [],
        lastAt: 5,
        category,
        armed: false,
        held: false,
        paused: true,
        areaAt: null,
      },
    };
    const badRun = {
      ...good,
      league: 'Old',
      state: { ...good.state, runs: [{ nope: 1 }], lastAt: 1 },
    };
    expect(sanitizeSplitsFile([good, { game: 'poe3', league: 'x', state: {} }, badRun])).toEqual([
      good,
      { ...badRun, state: { ...badRun.state, runs: [] } },
    ]);
    expect(sanitizeSplitsFile('garbage')).toEqual([]);
    // A bad category or hold reads as Softcore trade, not held; a run without them too. A file
    // saved before Get ready was needed reads as not ready, the clock standing.
    const run = {
      startedAt: 1,
      seed: 1,
      character: 'Exile',
      characterClass: 'Witch',
      level: 2,
      splits: [],
      deaths: [],
      activeMs: 0,
      finishedAt: null,
    };
    const old = { ...good, state: { live: run, runs: [], lastAt: 5, category: 'x', held: 2 } };
    expect(sanitizeSplitsFile([old])[0]?.state).toEqual({
      ...good.state,
      live: { ...run, category, diedAt: null },
    });
    const died = { ...run, category: { hardcore: true, ssf: true }, diedAt: 9 };
    const hc = { ...good, state: { ...good.state, runs: [died], held: true } };
    expect(sanitizeSplitsFile([hc])).toEqual([hc]);
    expect(sanitizeSplitsFile([good, { ...good, state: { ...good.state, lastAt: 9 } }])).toEqual([
      good,
    ]);
  });
});
