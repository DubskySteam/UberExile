// Synced store definition + registry. The main window hosts every registered store (host.ts).
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { type ActionArgs, type Reducers, STORE_NAME_PATTERN } from './types';

export interface SyncedStore<S extends object, R extends Reducers<S> = Reducers<S>> {
  readonly name: string;
  /** Main window only: a normal zustand hook over the authoritative state. */
  readonly useStore: UseBoundStore<StoreApi<S>>;
  getState(): S;
  /** Main window: apply a reducer locally. */
  dispatch<K extends keyof R & string>(action: K, ...args: ActionArgs<R[K]>): void;
}

/** Untyped view used by the host. */
export interface SyncedEntry {
  name: string;
  getState(): unknown;
  subscribe(listener: () => void): () => void;
  apply(action: string, payload: unknown): void;
}

const registry = new Map<string, SyncedEntry>();
const registerListeners = new Set<(entry: SyncedEntry) => void>();

export function createSyncedStore<S extends object, R extends Reducers<S>>(
  name: string,
  initial: S,
  reducers: R,
): SyncedStore<S, R> {
  if (!STORE_NAME_PATTERN.test(name)) {
    throw new Error(`synced store name "${name}" must match ${STORE_NAME_PATTERN}`);
  }
  const useStore = create<S>()(() => initial);

  const apply = (action: string, payload: unknown) => {
    const reducer = Object.hasOwn(reducers, action) ? reducers[action] : undefined;
    if (!reducer) {
      console.warn(`synced store ${name}: unknown action ${action}`);
      return;
    }
    try {
      useStore.setState(reducer(useStore.getState(), payload), true);
    } catch (e) {
      console.error(`synced store ${name}: action ${action} failed`, e);
    }
  };

  const entry: SyncedEntry = {
    name,
    getState: useStore.getState,
    subscribe: (l) => useStore.subscribe(l),
    apply,
  };
  // A re-evaluated module (HMR) replaces the old entry instead of failing.
  if (registry.has(name)) console.warn(`synced store ${name} registered twice; replacing`);
  registry.set(name, entry);
  for (const l of registerListeners) l(entry);

  return {
    name,
    useStore,
    getState: useStore.getState,
    dispatch: (action, ...args) => apply(action, args[0]),
  };
}

/** All registered stores now, plus a callback for stores registered later. */
export function watchRegistry(onEntry: (entry: SyncedEntry) => void): () => void {
  for (const e of registry.values()) onEntry(e);
  registerListeners.add(onEntry);
  return () => registerListeners.delete(onEntry);
}

export function getEntry(name: string): SyncedEntry | undefined {
  return registry.get(name);
}
