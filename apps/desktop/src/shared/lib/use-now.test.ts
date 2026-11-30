import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startVisibleTicker, type VisibilitySource } from './use-now';

function fakeDocument(state: DocumentVisibilityState) {
  const listeners = new Set<() => void>();
  const doc = {
    visibilityState: state,
    addEventListener: (_: 'visibilitychange', l: () => void) => listeners.add(l),
    removeEventListener: (_: 'visibilitychange', l: () => void) => listeners.delete(l),
    set(next: DocumentVisibilityState) {
      doc.visibilityState = next;
      for (const l of listeners) l();
    },
    listeners,
  };
  return doc satisfies VisibilitySource;
}

describe('startVisibleTicker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks right away and then on the interval while visible', () => {
    const tick = vi.fn();
    startVisibleTicker(1000, tick, fakeDocument('visible'));
    expect(tick).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(tick).toHaveBeenCalledTimes(4);
  });

  it('pauses while hidden and refreshes once when shown again', () => {
    const tick = vi.fn();
    const doc = fakeDocument('visible');
    startVisibleTicker(1000, tick, doc);
    doc.set('hidden');
    vi.advanceTimersByTime(5000);
    expect(tick).toHaveBeenCalledTimes(1);
    doc.set('visible');
    expect(tick).toHaveBeenCalledTimes(2);
  });

  it('stops the timer and the listener', () => {
    const tick = vi.fn();
    const doc = fakeDocument('visible');
    const stop = startVisibleTicker(1000, tick, doc);
    stop();
    vi.advanceTimersByTime(5000);
    expect(tick).toHaveBeenCalledTimes(1);
    expect(doc.listeners.size).toBe(0);
  });
});
