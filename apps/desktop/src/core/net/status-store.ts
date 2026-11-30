// Main window only: hosts the synced rate-limit status; the overlay mirrors it by name.
import type { LaneStatus } from '@uberexile/domain/net';
import { createSyncedStore } from '@/core/sync';
import { httpStatus, onHttpChange } from './http';
import {
  HTTP_STATUS_STORE,
  type HttpStatusState,
  INITIAL_HTTP_STATUS,
  refreshDelayMs,
  toHttpStatus,
} from './status-state';

export const httpStatusStore = createSyncedStore(HTTP_STATUS_STORE, INITIAL_HTTP_STATUS, {});

export interface HttpStatusDeps {
  status(): LaneStatus[];
  onChange(listener: () => void): () => void;
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}

const appDeps: HttpStatusDeps = {
  status: httpStatus,
  onChange: onHttpChange,
  now: () => Date.now(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/**
 * Recomputes the view on every limiter change, and on a timer only while a countdown runs or a
 * window is emptying. The store is written (and synced) only when the view changed.
 */
export function startHttpStatusSync(deps: HttpStatusDeps = appDeps): () => void {
  let timer: unknown = null;
  let last = JSON.stringify(httpStatusStore.getState());
  const refresh = () => {
    if (timer !== null) deps.clearTimer(timer);
    timer = null;
    const next: HttpStatusState = toHttpStatus(deps.status(), deps.now());
    const json = JSON.stringify(next);
    if (json !== last) {
      last = json;
      httpStatusStore.useStore.setState(next, true);
    }
    const delay = refreshDelayMs(next);
    if (delay !== null) timer = deps.setTimer(refresh, delay);
  };
  const stop = deps.onChange(refresh);
  refresh();
  return () => {
    stop();
    if (timer !== null) deps.clearTimer(timer);
  };
}
