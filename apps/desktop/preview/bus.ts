// In-page stand-in for Rust → TS events in the browser preview.
import type * as Real from '../src/core/ipc/bindings';

export type RealEvents = typeof Real.events;
type Callback<K extends keyof RealEvents> = Parameters<RealEvents[K]['listen']>[0];
export type Payload<K extends keyof RealEvents> = Parameters<Callback<K>>[0]['payload'];

const listeners = new Map<string, Set<(e: unknown) => void>>();
let nextId = 1;

/** Delivers `payload` to every listener of `name`, like an `emit` from Rust. */
export function emitEvent<K extends keyof RealEvents>(name: K, payload: Payload<K>): void {
  const event = { event: name, id: nextId++, payload };
  for (const cb of listeners.get(name) ?? []) cb(event);
}

/** The `events.<name>` object of the bindings: `listen`, `once`, `emit`, and the per-window call. */
export function fakeEvent<K extends keyof RealEvents>(name: K): RealEvents[K] {
  const listen = async (cb: (e: unknown) => void) => {
    const set = listeners.get(name) ?? new Set();
    listeners.set(name, set);
    set.add(cb);
    return () => void set.delete(cb);
  };
  const obj = {
    listen,
    once: async (cb: (e: unknown) => void) => {
      const off = await listen((e) => {
        off();
        cb(e);
      });
      return off;
    },
    emit: async (payload: Payload<K>) => emitEvent(name, payload),
  };
  return Object.assign(() => obj, obj) as unknown as RealEvents[K];
}
