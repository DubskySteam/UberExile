import { type HistoryEntry, parseTradeWhisper, type Trade } from '@uberexile/domain/whisper-trade';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import {
  createLedgerStore,
  type LedgerStore,
  ledgerLeagueData,
  newlyDone,
  recordLedger,
} from './ledger-store';

const REQUEST = parseTradeWhisper(
  'Hi, I would like to buy your Goldrim Leather Cap listed for 2 chaos in Standard',
  'poe1',
);
const trade = (id: string, state: Trade['state'], updatedAt = 10): Trade => {
  if (!REQUEST) throw new Error('fixture');
  return {
    id,
    direction: 'incoming',
    player: 'Bob',
    request: REQUEST,
    state,
    createdAt: 0,
    updatedAt,
    lastWhisper: '',
  };
};

/** A fake persisted file: survives "restarts" (new recordLedger calls). */
function fakeDisk(initial: unknown = undefined) {
  let saved: unknown = initial;
  return {
    io: {
      read: vi.fn(async () => saved),
      write: vi.fn(async (entries: HistoryEntry[]) => {
        saved = structuredClone(entries);
      }),
    },
    get saved() {
      return saved;
    },
  };
}

const source = () => create<{ trades: Trade[] }>(() => ({ trades: [] }));
const tick = () => new Promise((r) => setTimeout(r, 0));
let ledger: LedgerStore;

describe('trade ledger', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it('newlyDone finds only trades that just reached done', () => {
    expect(newlyDone([trade('a', 'trading')], [trade('a', 'done')]).map((t) => t.id)).toEqual([
      'a',
    ]);
    expect(newlyDone([trade('a', 'done')], [trade('a', 'done')])).toEqual([]);
    expect(newlyDone([], [trade('b', 'done'), trade('c', 'new')]).map((t) => t.id)).toEqual(['b']);
  });

  it('records finished trades and survives a restart', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const disk = fakeDisk();
    const store = source();
    ledger = createLedgerStore(disk.io);
    const stop = recordLedger({ useStore: store }, ledger);
    await vi.runAllTimersAsync();
    store.setState({ trades: [trade('a', 'trading')] });
    store.setState({ trades: [trade('a', 'done', 42)] });
    store.setState({ trades: [trade('a', 'dismissed', 43)] });
    await vi.runAllTimersAsync();
    stop();
    expect(disk.io.write).toHaveBeenCalledTimes(1);

    // "Restart": fresh in-memory state, same disk.
    ledger = createLedgerStore(disk.io);
    const stop2 = recordLedger({ useStore: source() }, ledger);
    await vi.runAllTimersAsync();
    stop2();
    expect(ledger.useStore.getState().value).toMatchObject([{ id: 'a', finishedAt: 42 }]);
  });

  it('trades finished before the file is read are merged, not lost', async () => {
    const old = { id: 'old', direction: 'incoming', player: 'X', request: REQUEST, finishedAt: 1 };
    let release: (v: unknown) => void = () => {};
    const io = {
      read: () => new Promise<unknown>((r) => (release = r)),
      write: vi.fn(async () => {}),
    };
    const store = source();
    ledger = createLedgerStore(io);
    const stop = recordLedger({ useStore: store }, ledger);
    store.setState({ trades: [trade('new', 'done', 50)] });
    release([old]);
    await tick();
    stop();
    expect(ledger.useStore.getState().value.map((e) => e.id)).toEqual(['new', 'old']);
    expect(io.write).toHaveBeenCalled();
  });

  it('a failed read never overwrites the file', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const io = { read: vi.fn(async () => Promise.reject(new Error('io'))), write: vi.fn() };
    const store = source();
    ledger = createLedgerStore(io);
    const stop = recordLedger({ useStore: store }, ledger);
    await vi.runAllTimersAsync();
    store.setState({ trades: [trade('a', 'done')] });
    await vi.runAllTimersAsync();
    stop();
    expect(io.write).not.toHaveBeenCalled();
    expect(ledger.useStore.getState()).toMatchObject({ loaded: false, value: [{ id: 'a' }] });
  });

  it('tags trades with the game and drops trades past the age limit', async () => {
    const DAY = 24 * 60 * 60 * 1000;
    const old = { id: 'old', direction: 'incoming', player: 'X', request: REQUEST, finishedAt: 1 };
    const disk = fakeDisk([old]);
    const store = source();
    ledger = createLedgerStore(disk.io);
    const stop = recordLedger({ useStore: store }, ledger, () => 'poe2');
    await tick();
    store.setState({ trades: [trade('new', 'done', 400 * DAY)] });
    stop();
    expect(ledger.useStore.getState().value).toEqual([
      expect.objectContaining({ id: 'new', game: 'poe2', finishedAt: 400 * DAY }),
    ]);
  });

  it('corrupt files load as empty history', async () => {
    const disk = fakeDisk({ nope: true });
    ledger = createLedgerStore(disk.io);
    const stop = recordLedger({ useStore: source() }, ledger);
    await tick();
    stop();
    expect(ledger.useStore.getState()).toEqual({ value: [], loaded: true });
  });

  it('deleting a league from Settings → Data is saved', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const entry = (id: string, league: string) => ({
      id,
      direction: 'incoming',
      player: 'SynBuyer',
      request: { ...REQUEST, league },
      finishedAt: 10,
      outcome: 'completed',
      game: 'poe1',
    });
    const disk = fakeDisk([entry('a', 'Old'), entry('b', 'Now')]);
    ledger = createLedgerStore(disk.io);
    const stop = ledger.start();
    await vi.runAllTimersAsync();
    const data = ledgerLeagueData(ledger);
    expect(data.leagues('poe1').map((l) => l.league)).toEqual(['Old', 'Now']);
    data.drop('poe1', ['Old']);
    await vi.runAllTimersAsync();
    stop();
    expect((disk.saved as HistoryEntry[]).map((e) => e.id)).toEqual(['b']);
    expect(data.total()).toBe(1);
  });
});
