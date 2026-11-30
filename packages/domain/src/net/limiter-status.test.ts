import { describe, expect, it } from 'vitest';
import { fakeClock, response } from '../test-utils/http';
import type { FetchLike } from './index';
import { laneLabel } from './lane-labels';
import { createLimitedFetch } from './limited-fetch';
import { RateLimiter } from './rate-limit';

// Display snapshots of the limiter. Header values follow the real header format.

const SEARCH_HEADERS = (hits: number, penalty = 0) => ({
  'X-Rate-Limit-Policy': 'trade-search-request-limit',
  'X-Rate-Limit-Rules': 'Ip',
  'X-Rate-Limit-Ip': '5:10:60,15:60:300',
  'X-Rate-Limit-Ip-State': `${hits}:10:${penalty},${hits}:60:0`,
});

describe('RateLimiter.status', () => {
  it('counts own sends per window and reports no wait while there is room', () => {
    const l = new RateLimiter([{ maxHits: 3, period: 10, penalty: 0 }]);
    l.recordSend(0);
    l.recordSend(1000);
    expect(l.status(2000)).toEqual({
      waitMs: 0,
      penaltyMs: 0,
      windows: [{ maxHits: 3, period: 10, used: 2 }],
    });
    // Both sends aged out of the 10 s window.
    expect(l.status(11_500).windows[0]?.used).toBe(0);
  });

  it('uses the server count when it is higher and shows the wait at the limit', () => {
    const l = new RateLimiter();
    l.update(
      {
        policy: 'p',
        rules: [
          {
            name: 'Ip',
            windows: [{ maxHits: 5, period: 10, penalty: 60 }],
            state: [{ hits: 5, period: 10, activePenalty: 0 }],
          },
        ],
      },
      0,
    );
    const s = l.status(4000);
    expect(s.windows).toEqual([{ maxHits: 5, period: 10, used: 5 }]);
    expect(s.waitMs).toBe(6000);
    expect(s.penaltyMs).toBe(0);
  });

  it('reports a penalty or 429 lockout separately', () => {
    const l = new RateLimiter([{ maxHits: 10, period: 10, penalty: 0 }]);
    l.onTooManyRequests(30, null, 0);
    expect(l.status(10_000)).toMatchObject({ waitMs: 20_000, penaltyMs: 20_000 });
  });

  it('does not change the limiter (status is read-only)', () => {
    const l = new RateLimiter([{ maxHits: 1, period: 10, penalty: 0 }]);
    l.status(0);
    expect(l.delayMs(0)).toBe(0);
  });
});

describe('createLimitedFetch status', () => {
  it('starts empty, then shows one labelled lane per policy with its usage', async () => {
    const { clock } = fakeClock();
    let changes = 0;
    const f = createLimitedFetch({
      fetch: async () => response(200, SEARCH_HEADERS(1)),
      clock,
      onChange: () => changes++,
    });
    expect(f.status()).toEqual([]);
    await f('https://www.pathofexile.com/api/trade/search/Standard', { method: 'POST' });
    expect(changes).toBeGreaterThanOrEqual(3); // queued, sent, response, released
    // The route lane used for the first request is replaced by the policy lane.
    expect(f.status()).toEqual([
      expect.objectContaining({
        label: 'Trade search',
        policy: 'trade-search-request-limit',
        route: null,
        pending: 0,
        waiting: false,
        waitMs: 0,
        windows: [
          { maxHits: 5, period: 10, used: 1 },
          { maxHits: 15, period: 60, used: 1 },
        ],
        last429At: null,
      }),
    ]);
  });

  it('shows pending and waiting requests while one sleeps for the limit', async () => {
    const { clock } = fakeClock();
    let lanesWhileSleeping: ReturnType<typeof f.status> = [];
    const sleepClock = {
      now: clock.now,
      sleep: async (ms: number) => {
        lanesWhileSleeping = f.status();
        await clock.sleep(ms);
      },
    };
    const fetch: FetchLike = async () => response(200, SEARCH_HEADERS(5));
    const f = createLimitedFetch({ fetch, clock: sleepClock });
    const url = 'https://www.pathofexile.com/api/trade/search/Standard';
    await Promise.all([f(url, { method: 'POST' }), f(url, { method: 'POST' })]);
    expect(lanesWhileSleeping).toEqual([
      expect.objectContaining({ label: 'Trade search', pending: 1, waiting: true, waitMs: 10_000 }),
    ]);
    expect(f.status()[0]).toMatchObject({ pending: 0, waiting: false });
  });

  it('remembers the last 429 and the lockout', async () => {
    const { clock } = fakeClock();
    const f = createLimitedFetch({
      fetch: async () => response(429, { 'Retry-After': '30' }),
      clock,
      maxRetries: 0,
    });
    await f('https://poe.ninja/poe1/api/economy/exchange/current/overview?type=Currency');
    expect(f.status()[0]).toMatchObject({
      label: 'poe.ninja',
      last429At: 0,
      waitMs: 30_000,
      penaltyMs: 30_000,
    });
  });
});

describe('createLimitedFetch status robustness', () => {
  it('a throwing onChange never blocks or changes a request', async () => {
    const { clock } = fakeClock();
    const f = createLimitedFetch({
      fetch: async () => response(200),
      clock,
      onChange: () => {
        throw new Error('view broke');
      },
    });
    const url = 'https://poe.ninja/poe1/api/economy/leagues';
    expect((await f(url)).status).toBe(200);
    expect((await f(url)).status).toBe(200);
    expect(f.status()[0]?.pending).toBe(0);
  });

  it('pending returns to 0 after a network error or a too-long wait', async () => {
    const { clock } = fakeClock();
    const failing = createLimitedFetch({
      fetch: async () => {
        throw new Error('offline');
      },
      clock,
    });
    await expect(failing('https://poe.ninja/x/y')).rejects.toThrow('offline');
    expect(failing.status()[0]).toMatchObject({ pending: 0, waiting: false });

    const locked = createLimitedFetch({
      fetch: async () => response(429, { 'Retry-After': '600' }),
      clock,
      maxRetries: 0,
      maxWaitMs: 1000,
    });
    await locked('https://poe.ninja/x/y');
    await expect(locked('https://poe.ninja/x/y')).rejects.toThrow('rate limited');
    expect(locked.status()[0]).toMatchObject({ pending: 0, waiting: false, waitMs: 600_000 });
  });
});

describe('laneLabel', () => {
  it.each([
    ['www.pathofexile.com', 'trade-fetch-request-limit', null, 'Trade listings'],
    ['www.pathofexile.com', 'something-new', null, 'www.pathofexile.com (something-new)'],
    ['www.pathofexile.com', null, 'www.pathofexile.com/api/trade/data', 'Trade data'],
    ['poe.ninja', null, 'poe.ninja/poe1/api/economy/exchange/current', 'poe.ninja'],
    ['example.com', null, 'example.com/x', 'example.com'],
  ])('%s %s %s → %s', (host, policy, route, label) => {
    expect(laneLabel(host, policy, route)).toBe(label);
  });
});
