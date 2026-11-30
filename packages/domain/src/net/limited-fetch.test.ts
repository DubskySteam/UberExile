import { describe, expect, it } from 'vitest';
import { fakeClock, response } from '../test-utils/http';
import { createLimitedFetch, type FetchLike, RateLimitedError } from './index';

describe('createLimitedFetch', () => {
  it('adds default headers, per-request headers win', async () => {
    const seen: Record<string, string>[] = [];
    const fetch: FetchLike = async (_url, init) => {
      seen.push(init?.headers ?? {});
      return response(200);
    };
    const { clock } = fakeClock();
    const f = createLimitedFetch({ fetch, clock, headers: { 'User-Agent': 'UA', A: '1' } });
    await f('https://poe.ninja/api/data/x', { headers: { A: '2' } });
    expect(seen[0]).toEqual({ 'User-Agent': 'UA', A: '2' });
  });

  it('queues requests instead of failing when the learned limit is reached', async () => {
    const { clock, sleeps } = fakeClock();
    let hits = 0;
    const fetch: FetchLike = async () => {
      hits++;
      return response(200, {
        'X-Rate-Limit-Policy': 'p',
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': '2:10:60',
        'X-Rate-Limit-Ip-State': `${hits}:10:0`,
      });
    };
    const f = createLimitedFetch({ fetch, clock });
    const results = await Promise.all(
      [1, 2, 3].map((i) => f(`https://www.pathofexile.com/api/trade/search/L${i}`)),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(sleeps).toEqual([10_000]); // third request waited for the window
  });

  it('retries once after a 429, waiting for Retry-After', async () => {
    const { clock, sleeps } = fakeClock();
    const statuses = [429, 200];
    const fetch: FetchLike = async () => response(statuses.shift() ?? 500, { 'Retry-After': '5' });
    const f = createLimitedFetch({ fetch, clock });
    const res = await f('https://www.pathofexile.com/api/trade/data/leagues');
    expect(res.status).toBe(200);
    expect(sleeps).toEqual([5000]);
  });

  it('returns the 429 after maxRetries', async () => {
    const { clock } = fakeClock();
    const fetch: FetchLike = async () => response(429, { 'Retry-After': '1' });
    const f = createLimitedFetch({ fetch, clock, maxRetries: 0 });
    expect((await f('https://www.pathofexile.com/api/trade/data/leagues')).status).toBe(429);
  });

  it('applies default windows to routes without headers', async () => {
    const { clock, sleeps } = fakeClock();
    const fetch: FetchLike = async () => response(200);
    const f = createLimitedFetch({
      fetch,
      clock,
      defaultWindows: [{ maxHits: 1, period: 2, penalty: 0 }],
    });
    await Promise.all([f('https://poe.ninja/api/data/a'), f('https://poe.ninja/api/data/b')]);
    expect(sleeps).toEqual([2000]);
  });

  it('a failing request does not block the queue', async () => {
    const { clock } = fakeClock();
    let n = 0;
    const fetch: FetchLike = async () => {
      if (n++ === 0) throw new Error('offline');
      return response(200);
    };
    const f = createLimitedFetch({ fetch, clock });
    const [a, b] = await Promise.allSettled([
      f('https://poe.ninja/a/x'),
      f('https://poe.ninja/a/y'),
    ]);
    expect(a.status).toBe('rejected');
    expect(b.status === 'fulfilled' && b.value.status).toBe(200);
  });

  it('serialises two routes that share a policy (one limiter, no stale bursts)', async () => {
    const { clock, sleeps } = fakeClock();
    let hits = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    const fetch: FetchLike = async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight--;
      hits++;
      return response(200, {
        'X-Rate-Limit-Policy': 'shared',
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': '2:10:60',
        'X-Rate-Limit-Ip-State': `${hits}:10:0`,
      });
    };
    const f = createLimitedFetch({ fetch, clock });
    await f('https://www.pathofexile.com/api/trade/search/L');
    await f('https://www.pathofexile.com/api/trade/fetch/a');
    await Promise.all([
      f('https://www.pathofexile.com/api/trade/search/L'),
      f('https://www.pathofexile.com/api/trade/fetch/b'),
    ]);
    expect(maxInFlight).toBe(1);
    // hits 2 of 2 after the first two: both later requests must wait for the window.
    expect(sleeps.length).toBeGreaterThanOrEqual(1);
    expect(hits).toBe(4);
  });

  it('waits for the active penalty after a 429 without Retry-After', async () => {
    const { clock, sleeps } = fakeClock();
    const statuses = [429, 200];
    const fetch: FetchLike = async () =>
      response(statuses.shift() ?? 500, {
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': '5:10:30',
        'X-Rate-Limit-Ip-State': '6:10:30',
      });
    const f = createLimitedFetch({ fetch, clock });
    expect((await f('https://www.pathofexile.com/api/trade/data/leagues')).status).toBe(200);
    expect(sleeps).toEqual([30_000]);
  });

  it('does not retry POSTs after a 429 by default', async () => {
    const { clock } = fakeClock();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls++;
      return response(429, { 'Retry-After': '1' });
    };
    const f = createLimitedFetch({ fetch, clock });
    const res = await f('https://www.pathofexile.com/api/trade/search/L', { method: 'POST' });
    expect(res.status).toBe(429);
    expect(calls).toBe(1);
  });

  it('fails with RateLimitedError instead of waiting past maxWaitMs, and frees the lane', async () => {
    const { clock, sleeps } = fakeClock();
    const fetch: FetchLike = async () => response(429, { 'Retry-After': '3600' });
    const f = createLimitedFetch({ fetch, clock, maxRetries: 0 });
    const url = 'https://www.pathofexile.com/api/trade/data/leagues';
    await f(url);
    await expect(f(url)).rejects.toBeInstanceOf(RateLimitedError);
    await expect(f(url)).rejects.toMatchObject({ waitMs: 3_600_000 });
    expect(sleeps).toEqual([]);
  });
});
