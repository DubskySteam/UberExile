import { useEffect, useState } from 'react';

/** The parts of `document` the ticker needs; injectable for tests. */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * Calls `tick` every `intervalMs` while the page is visible, and once right away whenever it
 * becomes visible again. A hidden window (closed to the tray) runs no timer. Returns a stop function.
 */
export function startVisibleTicker(
  intervalMs: number,
  tick: () => void,
  doc: VisibilitySource,
): () => void {
  let id: ReturnType<typeof setInterval> | null = null;
  const sync = () => {
    if (doc.visibilityState === 'visible') {
      tick();
      id ??= setInterval(tick, intervalMs);
    } else if (id !== null) {
      clearInterval(id);
      id = null;
    }
  };
  sync();
  doc.addEventListener('visibilitychange', sync);
  return () => {
    doc.removeEventListener('visibilitychange', sync);
    if (id !== null) clearInterval(id);
  };
}

/** Current time in ms, refreshed every `intervalMs` while the window is visible. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => startVisibleTicker(intervalMs, () => setNow(Date.now()), document), [intervalMs]);
  return now;
}
