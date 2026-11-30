// Main window: broadcast snapshots of every synced store and apply actions from the overlay.
import { getEntry, type SyncedEntry, watchRegistry } from './store';
import {
  ACTION_EVENT,
  type ActionMessage,
  REQUEST_EVENT,
  type RequestMessage,
  type SyncTransport,
  snapshotEvent,
} from './types';

/** Minimum gap between snapshots of one store (~30/s). */
export const SNAPSHOT_INTERVAL_MS = 33;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function hostEntry(entry: SyncedEntry, transport: SyncTransport): () => void {
  let last = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    timer = null;
    last = Date.now();
    transport.send(snapshotEvent(entry.name), { state: entry.getState() });
  };
  // Leading edge right away, then at most one trailing snapshot per interval with the latest state.
  const schedule = () => {
    if (timer) return;
    const wait = last + SNAPSHOT_INTERVAL_MS - Date.now();
    if (wait <= 0) flush();
    else timer = setTimeout(flush, wait);
  };

  const unsubscribe = entry.subscribe(schedule);
  flush(); // an overlay that is already open picks up the current state (e.g. after a main reload)
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}

/** Call once from the main window. Resolves to a stop function once listeners are active. */
export async function startSyncHost(transport: SyncTransport): Promise<() => void> {
  const offRequest = await transport.listen(REQUEST_EVENT, (msg) => {
    if (!isRecord(msg) || typeof msg.name !== 'string') return;
    const { name } = msg as unknown as RequestMessage;
    const entry = getEntry(name);
    if (entry) transport.send(snapshotEvent(name), { state: entry.getState() });
    else console.warn(`sync-request for unknown store ${name}`);
  });

  const offAction = await transport.listen(ACTION_EVENT, (msg) => {
    if (!isRecord(msg) || typeof msg.name !== 'string' || typeof msg.action !== 'string') return;
    const { name, action, payload } = msg as unknown as ActionMessage;
    const entry = getEntry(name);
    if (entry) entry.apply(action, payload);
    else console.warn(`sync-action for unknown store ${name}`);
  });

  const hosted = new Map<string, () => void>();
  const stopWatch = watchRegistry((entry) => {
    hosted.get(entry.name)?.();
    hosted.set(entry.name, hostEntry(entry, transport));
  });
  return () => {
    stopWatch();
    offRequest();
    offAction();
    for (const stop of hosted.values()) stop();
    hosted.clear();
  };
}
