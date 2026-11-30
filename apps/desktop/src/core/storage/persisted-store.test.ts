import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPersistedStore, type PersistIo } from './persisted-store';

function memoryIo(initial: unknown) {
  let disk = initial;
  const io: PersistIo<string[]> & { writes: string[][] } = {
    writes: [],
    read: vi.fn(async () => disk),
    write: vi.fn(async (v: string[]) => {
      io.writes.push(v);
      disk = v;
    }),
  };
  return io;
}

const sanitize = (raw: unknown) =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];

function make(io: PersistIo<string[]>, merge?: (a: string[], b: string[]) => string[]) {
  return createPersistedStore({ file: 'x.json', key: 'k', initial: [], sanitize, merge, io });
}

describe('createPersistedStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('loads, then saves each change after the debounce', async () => {
    const io = memoryIo(['a', 7]);
    const store = make(io);
    const stop = store.start();
    await vi.runAllTimersAsync();
    expect(store.useStore.getState()).toEqual({ value: ['a'], loaded: true });
    store.update((v) => [...v, 'b']);
    store.update((v) => [...v, 'c']);
    expect(io.writes).toEqual([]);
    await vi.advanceTimersByTimeAsync(500);
    expect(io.writes).toEqual([['a', 'b', 'c']]);
    stop();
  });

  it('merges changes made before the file loaded, then saves them', async () => {
    const io = memoryIo(['old']);
    const store = make(io, (loaded, early) => [...loaded, ...early]);
    store.start();
    store.update((v) => [...v, 'early']);
    await vi.runAllTimersAsync();
    expect(store.useStore.getState().value).toEqual(['old', 'early']);
    expect(io.writes).toEqual([['old', 'early']]);
  });

  it('never saves when loading failed', async () => {
    const io = memoryIo([]);
    vi.mocked(io.read).mockRejectedValueOnce(new Error('locked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = make(io);
    store.start();
    await vi.runAllTimersAsync();
    store.update(() => ['session only']);
    await vi.runAllTimersAsync();
    expect(store.useStore.getState().loaded).toBe(false);
    expect(io.write).not.toHaveBeenCalled();
  });

  it('writes a pending change right away on stop', async () => {
    const io = memoryIo([]);
    const store = make(io);
    const stop = store.start();
    await vi.runAllTimersAsync();
    store.update(() => ['x']);
    stop();
    expect(io.writes).toEqual([['x']]);
  });

  it('saves nothing for changes made after stop', async () => {
    const io = memoryIo([]);
    const store = make(io);
    const stop = store.start();
    await vi.runAllTimersAsync();
    stop();
    store.update(() => ['late']);
    await vi.runAllTimersAsync();
    expect(io.write).not.toHaveBeenCalled();
  });

  it('ignores a load that finishes after stop', async () => {
    const io = memoryIo(['late']);
    const store = make(io);
    const stop = store.start();
    stop();
    await vi.runAllTimersAsync();
    expect(store.useStore.getState().loaded).toBe(false);
  });
});
