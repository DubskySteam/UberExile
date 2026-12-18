import type { LogEvent } from '@uberexile/domain/log';
import {
  createSession,
  type MapHistory,
  reduceSession,
  type SessionState,
} from '@uberexile/domain/session';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import { activateMapRuns, createMapRunsStore, type MapRunsStore } from './map-runs-store';

const MIN = 60_000;
const opts = { game: 'poe1' as const };
const gen: LogEvent = { type: 'area.generated', areaId: 'MapWorldsStrand', level: 83, seed: 7 };

/** A fake persisted file: survives "restarts" (new activateMapRuns calls). */
function fakeDisk(initial: unknown = undefined) {
  let saved: unknown = initial;
  return {
    io: {
      read: vi.fn(async () => saved),
      write: vi.fn(async (h: MapHistory) => {
        saved = structuredClone(h);
      }),
    },
    get saved() {
      return saved as MapHistory | undefined;
    },
  };
}

let store: MapRunsStore;
const runs = () => store.useStore.getState().value.runs;
const poe1 = { getGame: () => 'poe1' as const };

function setup(disk: ReturnType<typeof fakeDisk>, league = 'Settlers') {
  const source = create<SessionState>(() => createSession(0));
  let t = 0;
  store = createMapRunsStore(() => t, disk.io);
  const stop = activateMapRuns(
    poe1,
    {
      onSessionChange: (l) => source.subscribe(l),
      getLeague: () => league,
      now: () => t,
    },
    store,
  );
  const emit = (e: LogEvent, at: number) => {
    t = at;
    source.setState((s) => reduceSession(s, e, at, opts), true);
  };
  return { source, stop, emit };
}

const flush = () => vi.runAllTimersAsync();

beforeEach(() => {
  vi.useFakeTimers();
});

describe('activateMapRuns', () => {
  it('records a portal re-entry as one run and survives a restart', async () => {
    const disk = fakeDisk();
    const a = setup(disk);
    await flush();
    a.emit(gen, 1 * MIN);
    a.emit({ type: 'area.entered', area: 'Strand' }, 1 * MIN);
    a.emit({ type: 'area.entered', area: 'Hideout' }, 4 * MIN);
    a.emit(gen, 5 * MIN);
    a.emit({ type: 'area.entered', area: 'Strand' }, 5 * MIN);
    a.emit({ type: 'area.entered', area: 'Hideout' }, 7 * MIN);
    await flush();
    a.stop();

    expect(disk.saved?.runs).toEqual([
      {
        game: 'poe1',
        league: 'Settlers',
        name: 'Strand',
        areaId: 'MapWorldsStrand',
        areaLevel: 83,
        startedAt: MIN,
        activeMs: 5 * MIN,
      },
    ]);
    expect(disk.saved?.spans).toEqual([
      { game: 'poe1', league: 'Settlers', startedAt: MIN, lastEventAt: 7 * MIN },
    ]);

    const b = setup(disk);
    await flush();
    expect(runs()).toHaveLength(1);
    b.stop();
  });

  it('keeps the league from run start when the selection changes mid-run', async () => {
    const disk = fakeDisk();
    let league = 'Settlers';
    const source = create<SessionState>(() => createSession(0));
    store = createMapRunsStore(() => 0, disk.io);
    const stop = activateMapRuns(
      poe1,
      { onSessionChange: (l) => source.subscribe(l), getLeague: () => league, now: () => 0 },
      store,
    );
    await flush();
    source.setState((s) => reduceSession(s, gen, 1, opts));
    source.setState((s) => reduceSession(s, { type: 'area.entered', area: 'Strand' }, 1, opts));
    league = 'Standard';
    source.setState((s) => reduceSession(s, { type: 'area.entered', area: 'Hideout' }, 2, opts));
    expect(runs()[0]?.league).toBe('Settlers');
    stop();
  });

  it('tags a run with the character at its start', async () => {
    const a = setup(fakeDisk());
    await flush();
    const up: LogEvent = {
      type: 'character.level-up',
      character: 'Ann',
      characterClass: 'Witch',
      level: 90,
    };
    a.emit(up, MIN);
    a.emit(gen, 2 * MIN);
    a.emit({ type: 'area.entered', area: 'Strand' }, 2 * MIN);
    a.emit({ ...up, level: 91 }, 3 * MIN);
    a.emit({ type: 'area.entered', area: 'Hideout' }, 4 * MIN);
    expect(runs()[0]?.character).toEqual({ name: 'Ann', characterClass: 'Witch', level: 90 });
    a.stop();
  });

  it('merges activity from before the load and does not save after a failed read', async () => {
    const disk = fakeDisk({ runs: [], spans: [] });
    let release: (v: unknown) => void = () => {};
    disk.io.read.mockReturnValueOnce(new Promise((r) => (release = r)));
    const a = setup(disk);
    a.emit(gen, MIN);
    a.emit({ type: 'area.entered', area: 'Strand' }, MIN);
    release({ runs: [], spans: [] });
    await flush();
    expect(runs()).toHaveLength(1);
    expect(disk.saved?.runs).toHaveLength(1);
    a.stop();

    const broken = fakeDisk();
    broken.io.read.mockRejectedValueOnce(new Error('corrupt'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const b = setup(broken);
    await flush();
    b.emit(gen, MIN);
    b.emit({ type: 'area.entered', area: 'Strand' }, MIN);
    await flush();
    b.stop();
    expect(broken.io.write).not.toHaveBeenCalled();
  });

  it('ignores a session reset', async () => {
    const disk = fakeDisk();
    const a = setup(disk);
    await flush();
    a.source.setState(createSession(99), true);
    expect(store.useStore.getState().value.spans).toEqual([]);
    a.stop();
  });
});
