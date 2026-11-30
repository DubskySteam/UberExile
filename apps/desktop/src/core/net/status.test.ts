import type { LaneStatus } from '@uberexile/domain/net';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_HTTP_STATUS, refreshDelayMs, toHttpStatus } from './status-state';

vi.mock('./http', () => ({ httpStatus: () => [], onHttpChange: () => () => {} }));

import { httpStatusStore, startHttpStatusSync } from './status-store';

const lane = (over: Partial<LaneStatus> = {}): LaneStatus => ({
  key: 'k',
  host: 'www.pathofexile.com',
  policy: 'trade-search-request-limit',
  route: null,
  label: 'Trade search',
  pending: 0,
  waiting: false,
  last429At: null,
  waitMs: 0,
  penaltyMs: 0,
  windows: [{ maxHits: 5, period: 10, used: 1 }],
  ...over,
});

describe('toHttpStatus', () => {
  it('is idle with room left and nothing pending', () => {
    const s = toHttpStatus([lane()], 0);
    expect(s).toMatchObject({ level: 'idle', waitS: 0, pending: 0 });
    expect(s.lanes[0]).toMatchObject({
      level: 'idle',
      windows: [{ used: 1, maxHits: 5, period: 10 }],
    });
    expect(refreshDelayMs(s)).toBeNull();
  });

  it('busy while a request runs; near at 80 % of a window', () => {
    expect(toHttpStatus([lane({ pending: 1 })], 0).level).toBe('busy');
    const near = toHttpStatus([lane({ windows: [{ maxHits: 5, period: 10, used: 4 }] })], 0);
    expect(near.level).toBe('near');
    expect(refreshDelayMs(near)).toBe(5000);
  });

  it('cooldown with a whole-second countdown while a request waits or a penalty runs', () => {
    const waiting = toHttpStatus([lane({ pending: 1, waiting: true, waitMs: 7200 })], 0);
    expect(waiting).toMatchObject({ level: 'cooldown', waitS: 8, pending: 1 });
    expect(refreshDelayMs(waiting)).toBe(1000);
    const penalty = toHttpStatus([lane({ waitMs: 60_000, penaltyMs: 60_000 })], 0);
    expect(penalty.lanes[0]).toMatchObject({ level: 'cooldown', penalty: true, waitS: 60 });
  });

  it('a full window with nothing queued is near, not cooldown', () => {
    const s = toHttpStatus(
      [lane({ waitMs: 3000, windows: [{ maxHits: 5, period: 10, used: 5 }] })],
      0,
    );
    expect(s).toMatchObject({ level: 'near', waitS: 0 });
    expect(s.lanes[0]?.waitS).toBe(3);
  });

  it('shows the worst lane overall, sorts lanes by label and flags recent 429s', () => {
    const s = toHttpStatus(
      [
        lane({ key: 'a', label: 'poe.ninja', pending: 1 }),
        lane({ key: 'b', label: 'Trade listings', last429At: 1000, waitMs: 2000, penaltyMs: 2000 }),
      ],
      60_000,
    );
    expect(s.level).toBe('cooldown');
    expect(s.lanes.map((l) => l.label)).toEqual(['poe.ninja', 'Trade listings']);
    expect(s.lanes[1]?.recent429).toBe(true);
    expect(toHttpStatus([lane({ last429At: 0 })], 10 * 60_000).lanes[0]?.recent429).toBe(false);
  });
});

describe('startHttpStatusSync', () => {
  beforeEach(() => httpStatusStore.useStore.setState(INITIAL_HTTP_STATUS, true));

  function harness(initial: LaneStatus[]) {
    let lanes = initial;
    let listener = () => {};
    const timers: { fn: () => void; ms: number; cleared: boolean }[] = [];
    const deps = {
      status: () => lanes,
      onChange: (l: () => void) => {
        listener = l;
        return () => {};
      },
      now: () => 0,
      setTimer: (fn: () => void, ms: number) => {
        const t = { fn, ms, cleared: false };
        timers.push(t);
        return t;
      },
      clearTimer: (t: unknown) => {
        (t as { cleared: boolean }).cleared = true;
      },
    };
    return {
      deps,
      timers,
      set: (next: LaneStatus[]) => {
        lanes = next;
      },
      change: () => listener(),
      live: () => timers.filter((t) => !t.cleared),
    };
  }

  it('starts no timer while idle and does not rewrite an unchanged state', () => {
    const h = harness([lane()]);
    startHttpStatusSync(h.deps);
    const first = httpStatusStore.getState();
    expect(first.lanes).toHaveLength(1);
    h.change();
    expect(httpStatusStore.getState()).toBe(first); // same object: no setState, no sync emit
    expect(h.live()).toHaveLength(0);
  });

  it('ticks every second during a cooldown and stops once it is over', () => {
    const h = harness([lane({ pending: 1, waiting: true, waitMs: 2000 })]);
    startHttpStatusSync(h.deps);
    expect(httpStatusStore.getState()).toMatchObject({ level: 'cooldown', waitS: 2 });
    expect(h.live()).toEqual([expect.objectContaining({ ms: 1000 })]);
    h.set([lane()]);
    h.live()[0]?.fn();
    expect(httpStatusStore.getState().level).toBe('idle');
    expect(h.live()).toHaveLength(0);
  });

  it('ticks every 5 s while a window is nearly full and stops once it empties', () => {
    const h = harness([lane({ windows: [{ maxHits: 5, period: 10, used: 4 }] })]);
    startHttpStatusSync(h.deps);
    expect(httpStatusStore.getState().level).toBe('near');
    expect(h.live()).toEqual([expect.objectContaining({ ms: 5000 })]);
    h.set([lane({ windows: [{ maxHits: 5, period: 10, used: 0 }] })]);
    h.live()[0]?.fn();
    expect(httpStatusStore.getState().level).toBe('idle');
    expect(h.live()).toHaveLength(0);
  });

  it('a limiter change replaces the pending timer instead of adding one', () => {
    const h = harness([lane({ pending: 1 })]);
    startHttpStatusSync(h.deps);
    h.change();
    h.change();
    expect(h.live()).toHaveLength(1);
  });
});
