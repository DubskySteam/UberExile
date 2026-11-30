import { afterEach, describe, expect, it, vi } from 'vitest';
import { SNAPSHOT_INTERVAL_MS, startSyncHost } from './host';
import { dispatch, getSynced, startSyncMirror } from './mirror';
import { createSyncedStore } from './store';
import { type SyncTransport, snapshotEvent, TAURI_EVENT_PATTERN } from './types';

type Handler = (payload: unknown) => void;

/** Two linked ends: what one sends, the other's listeners receive (JSON round-trip). */
function fakePair() {
  const listeners = {
    main: new Map<string, Set<Handler>>(),
    overlay: new Map<string, Set<Handler>>(),
  };
  const sent: { from: 'main' | 'overlay'; event: string; payload: unknown }[] = [];
  const end = (self: 'main' | 'overlay', other: 'main' | 'overlay'): SyncTransport => ({
    send(event, payload) {
      sent.push({ from: self, event, payload });
      const copy = JSON.parse(JSON.stringify(payload)) as unknown;
      for (const h of listeners[other].get(event) ?? []) h(copy);
    },
    async listen(event, handler) {
      const set = listeners[self].get(event) ?? new Set<Handler>();
      listeners[self].set(event, set);
      set.add(handler);
      return () => set.delete(handler);
    },
  });
  return { main: end('main', 'overlay'), overlay: end('overlay', 'main'), sent };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
let uid = 0;
const counter = () =>
  createSyncedStore(
    `test.counter.${uid++}`,
    { count: 0 },
    {
      increment: (s, by: number) => ({ count: s.count + by }),
      reset: () => ({ count: 0 }),
      boom: (): { count: number } => {
        throw new Error('boom');
      },
    },
  );

const stops: (() => void)[] = [];
afterEach(() => {
  for (const s of stops.splice(0)) s();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('synced stores', () => {
  it('applies reducers locally in the main window', () => {
    const c = counter();
    c.dispatch('increment', 2);
    c.dispatch('reset');
    c.dispatch('increment', 5);
    expect(c.getState()).toEqual({ count: 5 });
  });

  it('broadcasts a snapshot on start and on change', async () => {
    const t = fakePair();
    const c = counter();
    stops.push(await startSyncHost(t.main));
    stops.push(startSyncMirror(t.overlay));
    expect(getSynced(c)).toBeUndefined();
    await flush(); // listener active → sync-request → snapshot
    expect(getSynced(c)).toEqual({ count: 0 });
    c.dispatch('increment', 3);
    await new Promise((r) => setTimeout(r, SNAPSHOT_INTERVAL_MS + 5));
    expect(getSynced(c)).toEqual({ count: 3 });
  });

  it('late join: an overlay started after changes gets the current state', async () => {
    const t = fakePair();
    const c = counter();
    stops.push(await startSyncHost(t.main));
    c.dispatch('increment', 7);
    stops.push(startSyncMirror(t.overlay));
    getSynced(c);
    await flush();
    expect(getSynced(c)).toEqual({ count: 7 });
    expect(t.sent.some((m) => m.event === 'sync-request')).toBe(true);
  });

  it('hosts stores registered after the host started', async () => {
    const t = fakePair();
    stops.push(await startSyncHost(t.main));
    const c = counter();
    expect(t.sent.at(-1)).toEqual({
      from: 'main',
      event: snapshotEvent(c.name),
      payload: { state: { count: 0 } },
    });
  });

  it('round-trips overlay actions through the main reducer', async () => {
    const t = fakePair();
    const c = counter();
    stops.push(await startSyncHost(t.main));
    stops.push(startSyncMirror(t.overlay));
    getSynced(c);
    await flush();
    dispatch(c, 'increment', 4);
    expect(c.getState()).toEqual({ count: 4 }); // main is authoritative
    await new Promise((r) => setTimeout(r, SNAPSHOT_INTERVAL_MS + 5));
    expect(getSynced(c)).toEqual({ count: 4 });
  });

  it('throttles snapshots and always sends the latest state', async () => {
    vi.useFakeTimers();
    const t = fakePair();
    const c = counter();
    stops.push(await startSyncHost(t.main));
    const snaps = () => t.sent.filter((m) => m.event === snapshotEvent(c.name));
    vi.advanceTimersByTime(SNAPSHOT_INTERVAL_MS);
    const before = snaps().length;
    for (let i = 0; i < 100; i++) c.dispatch('increment', 1);
    vi.advanceTimersByTime(SNAPSHOT_INTERVAL_MS);
    const burst = snaps().slice(before);
    expect(burst.length).toBeLessThanOrEqual(2);
    expect(burst.at(-1)?.payload).toEqual({ state: { count: 100 } });
  });

  it('ignores malformed messages, unknown actions and throwing reducers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = fakePair();
    const c = counter();
    stops.push(await startSyncHost(t.main));
    t.overlay.send('sync-action', 'nope');
    t.overlay.send('sync-action', { name: c.name, action: 'hack' });
    t.overlay.send('sync-action', { name: c.name, action: 'boom' });
    t.overlay.send('sync-action', { name: 'missing', action: 'increment', payload: 1 });
    t.overlay.send('sync-action', { name: c.name, action: 'toString' });
    expect(c.getState()).toEqual({ count: 0 });
    c.dispatch('increment', 1);
    expect(c.getState()).toEqual({ count: 1 });
  });

  it('stopping the host stops broadcasts', async () => {
    const t = fakePair();
    const c = counter();
    const stop = await startSyncHost(t.main);
    stop();
    const n = t.sent.length;
    c.dispatch('increment', 1);
    await new Promise((r) => setTimeout(r, SNAPSHOT_INTERVAL_MS + 5));
    expect(t.sent.length).toBe(n);
  });

  it('generates Tauri-safe event names and rejects unencodable store names', () => {
    for (const name of ['core.overlay-layout', 'dev.counter', 'a_b-c.d.e']) {
      expect(snapshotEvent(name)).toMatch(TAURI_EVENT_PATTERN);
    }
    expect(snapshotEvent('core.overlay-layout')).not.toBe(snapshotEvent('core-overlay.layout'));
    for (const event of ['sync-request', 'sync-action', snapshotEvent(counter().name)]) {
      expect(event).toMatch(TAURI_EVENT_PATTERN);
    }
    for (const bad of ['', 'a/b', 'a:b', 'a b', 'café', 'a.b!']) {
      expect(() => createSyncedStore(bad, {}, {})).toThrow();
    }
  });
});
