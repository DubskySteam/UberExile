import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { readDataKey, writeDataKey } from './data-file';

// A zustand store backed by one key of an app data file: load once, then save each change
// (debounced). Replaces the load-then-save code each history store used to carry.

/** Disk access; injectable for tests. */
export interface PersistIo<T> {
  read(): Promise<unknown>;
  write(value: T): Promise<void>;
}

export interface PersistedStoreOptions<T> {
  /** Data file and key, e.g. `trade-history.json` / `entries`. Both are frozen once shipped. */
  file: string;
  key: string;
  initial: T;
  /** Disk value → valid value. Must not throw: unreadable data becomes an empty value. */
  sanitize(raw: unknown): T;
  /**
   * Combines the loaded value with changes made before loading finished, so they aren't lost.
   * Without it, those early changes are dropped.
   */
  merge?(loaded: T, early: T): T;
  debounceMs?: number;
  io?: PersistIo<T>;
}

export interface PersistedState<T> {
  value: T;
  /** False until the file was read. Nothing is saved before that. */
  loaded: boolean;
}

export interface PersistedStore<T> {
  useStore: UseBoundStore<StoreApi<PersistedState<T>>>;
  /** Reads the file; saving starts once it loaded. Returns a disposer that writes pending changes. */
  start(): () => void;
  /** Changes the value; saved after the debounce once the file has loaded. */
  update(fn: (prev: T) => T): void;
}

export function createPersistedStore<T>(opts: PersistedStoreOptions<T>): PersistedStore<T> {
  const io: PersistIo<T> = opts.io ?? {
    read: () => readDataKey(opts.file, opts.key),
    write: (value) => writeDataKey(opts.file, opts.key, value),
  };
  const debounceMs = opts.debounceMs ?? 500;
  const useStore = create<PersistedState<T>>(() => ({ value: opts.initial, loaded: false }));
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  let run = 0;
  /** Between start() and its disposer. Changes outside that window are never saved. */
  let running = false;

  const write = (why: string) =>
    io
      .write(useStore.getState().value)
      .catch((e: unknown) => console.error(`${opts.file}: ${why} failed`, e));

  const scheduleSave = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void write('save');
    }, debounceMs);
  };

  return {
    useStore,
    update(fn) {
      useStore.setState((s) => ({ value: fn(s.value) }));
      dirty = true;
      if (running && useStore.getState().loaded) scheduleSave();
    },
    start() {
      const mine = ++run;
      running = true;
      dirty = false;
      useStore.setState({ value: opts.initial, loaded: false });
      io.read()
        .then((raw) => {
          if (mine !== run) return;
          const loaded = opts.sanitize(raw);
          const early = dirty && opts.merge ? opts.merge(loaded, useStore.getState().value) : null;
          useStore.setState({ value: early ?? loaded, loaded: true });
          if (early !== null) scheduleSave();
        })
        .catch((e: unknown) => {
          // Stay unloaded: saving now would overwrite the unreadable file with this session only.
          console.error(`${opts.file}: load failed; not saving this session`, e);
        });
      return () => {
        if (mine === run) {
          run++;
          running = false;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
          void write('final save');
        }
      };
    },
  };
}
