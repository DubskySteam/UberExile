// Overlay window: read-only mirrors of main-window synced stores, plus actions back to main.
import { create } from 'zustand';
import type { SyncedStore } from './store';
import {
  ACTION_EVENT,
  type ActionArgs,
  REQUEST_EVENT,
  type Reducers,
  type SyncTransport,
  snapshotEvent,
} from './types';

const useMirror = create<{ states: Record<string, unknown> }>(() => ({ states: {} }));

let transport: SyncTransport | null = null;
const unlisteners = new Map<string, Promise<() => void>>();
const wanted = new Set<string>();

function subscribe(name: string): void {
  const t = transport;
  if (!t || unlisteners.has(name)) return;
  const off = t.listen(snapshotEvent(name), (msg) => {
    if (typeof msg !== 'object' || msg === null || !('state' in msg)) return;
    const { state } = msg as { state: unknown };
    useMirror.setState((s) => ({ states: { ...s.states, [name]: state } }));
  });
  unlisteners.set(name, off);
  // Late join: once the listener is active, ask main for the current state.
  void off
    .then(() => {
      if (transport === t) t.send(REQUEST_EVENT, { name });
    })
    .catch((e: unknown) => console.error(`sync: listen ${name} failed`, e));
}

/** Start mirroring for the names in use. Call once from the overlay window. */
export function startSyncMirror(t: SyncTransport): () => void {
  transport = t;
  for (const name of wanted) subscribe(name);
  return () => {
    for (const off of unlisteners.values()) void off.then((f) => f());
    unlisteners.clear();
    wanted.clear();
    transport = null;
    useMirror.setState({ states: {} });
  };
}

/** Subscribe to a store by name (idempotent). `useSynced` calls this for you. */
export function ensureSynced(name: string): void {
  wanted.add(name);
  subscribe(name);
}

type Target<S extends object> = string | SyncedStore<S, Reducers<S>>;
const nameOf = <S extends object>(t: Target<S>) => (typeof t === 'string' ? t : t.name);

/** Latest mirrored state, or `undefined` before the first snapshot arrives. */
export function getSynced<S extends object>(target: Target<S>): S | undefined {
  const name = nameOf(target);
  ensureSynced(name);
  return useMirror.getState().states[name] as S | undefined;
}

/**
 * Overlay hook: `useSynced(store, (s) => s.count)` or `useSynced<MyState>('name')`.
 * Return primitives or stable references from `select` (zustand compares with Object.is).
 */
export function useSynced<S extends object, T = S>(
  target: Target<S>,
  select?: (state: S) => T,
): T | undefined {
  const name = nameOf(target);
  ensureSynced(name);
  return useMirror((s) => {
    const state = s.states[name] as S | undefined;
    if (state === undefined) return undefined;
    return select ? select(state) : (state as unknown as T);
  });
}

/** Overlay → main: run a reducer of a main-window store. */
export function dispatch<S extends object, R extends Reducers<S>, K extends keyof R & string>(
  target: SyncedStore<S, R> | string,
  action: K,
  ...args: ActionArgs<R[K]>
): void {
  if (!transport) {
    console.warn(`sync dispatch ${action} before startSyncMirror`);
    return;
  }
  transport.send(ACTION_EVENT, { name: nameOf(target), action, payload: args[0] });
}
