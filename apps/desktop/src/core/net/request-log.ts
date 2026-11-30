// Session-only request log: every attempt of `httpFetch`, newest last, at most
// REQUEST_LOG_MAX. Main window only (where httpFetch runs). Never persisted or sent anywhere.
import { pushRequest, type RequestRecord } from '@uberexile/domain/net';
import { useSyncExternalStore } from 'react';

let log: RequestRecord[] = [];
const listeners = new Set<() => void>();

export function recordRequest(r: RequestRecord): void {
  log = pushRequest(log, r);
  for (const l of listeners) l();
}

export const requestLog = (): readonly RequestRecord[] => log;

/** Returns a disposer. */
export function onRequestLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders on every new record; no timer. */
export const useRequestLog = (): readonly RequestRecord[] =>
  useSyncExternalStore(onRequestLog, requestLog);
