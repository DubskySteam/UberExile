import { describe, expect, it } from 'vitest';
import { fakeClock, response } from '../test-utils/http';
import { createLimitedFetch, type FetchLike } from './index';
import {
  pushRequest,
  REQUEST_LOG_MAX,
  type RequestRecord,
  requestKind,
  requestTarget,
  timelineRows,
} from './request-log';

function logged(fetch: FetchLike, extra: { maxRetries?: number } = {}) {
  const fake = fakeClock();
  const log: RequestRecord[] = [];
  const f = createLimitedFetch({
    fetch,
    clock: fake.clock,
    onRequest: (r) => log.push(r),
    ...extra,
  });
  return { f, log, ...fake };
}

const NINJA =
  'https://poe.ninja/poe1/api/economy/exchange/current/overview?league=Standard&type=Currency';
const LEAGUES = 'https://www.pathofexile.com/api/trade/data/leagues';

describe('request recording', () => {
  it('records an ok request with lane, method and the path only', async () => {
    const { f, log } = logged(async () => response(200));
    await f(NINJA);
    expect(log).toEqual([
      {
        id: 1,
        method: 'GET',
        target: 'poe.ninja/poe1/api/economy/exchange/current/overview',
        lane: 'poe.ninja',
        queuedAt: 0,
        sentAt: 0,
        endedAt: 0,
        status: 200,
        error: null,
        retry: false,
      },
    ]);
  });

  it('records HTTP errors and network errors', async () => {
    const { f, log } = logged(async (url) => {
      if (url.includes('fail')) throw new Error('offline');
      return response(503);
    });
    await f('https://poe.ninja/api/a');
    await expect(f('https://poe.ninja/api/fail')).rejects.toThrow('offline');
    expect(log.map((r) => [r.status, r.error, requestKind(r)])).toEqual([
      [503, null, 'error'],
      [null, 'network', 'error'],
    ]);
  });

  it('records a 429 and its retry, with the wait as queued time', async () => {
    const statuses = [429, 200];
    const { f, log } = logged(async () =>
      response(statuses.shift() ?? 500, { 'Retry-After': '5' }),
    );
    await f(LEAGUES);
    expect(log.map((r) => ({ s: r.status, retry: r.retry, kind: requestKind(r) }))).toEqual([
      { s: 429, retry: false, kind: 'limited' },
      { s: 200, retry: true, kind: 'ok' },
    ]);
    expect(log[1]).toMatchObject({ queuedAt: 0, sentAt: 5000, endedAt: 5000 });
  });

  it('records a request the limiter refused to wait for as rate-limited, never sent', async () => {
    const { f, log } = logged(async () => response(429, { 'Retry-After': '3600' }), {
      maxRetries: 0,
    });
    await f(LEAGUES);
    await expect(f(LEAGUES)).rejects.toThrow();
    expect(log[1]).toMatchObject({ sentAt: null, status: null, error: 'rate-limited' });
    expect(requestKind(log[1] as RequestRecord)).toBe('limited');
  });

  it('a throwing listener never breaks the request', async () => {
    const f = createLimitedFetch({
      fetch: async () => response(200),
      clock: fakeClock().clock,
      onRequest: () => {
        throw new Error('view bug');
      },
    });
    expect((await f(NINJA)).status).toBe(200);
  });
});

const rec = (id: number, patch: Partial<RequestRecord> = {}): RequestRecord => ({
  id,
  method: 'GET',
  target: 'poe.ninja/x',
  lane: 'poe.ninja',
  queuedAt: 0,
  sentAt: 0,
  endedAt: 0,
  status: 200,
  error: null,
  retry: false,
  ...patch,
});

describe('pushRequest', () => {
  it('keeps the newest records up to the cap', () => {
    let log: RequestRecord[] = [];
    for (let i = 1; i <= REQUEST_LOG_MAX + 5; i++) log = pushRequest(log, rec(i));
    expect(log).toHaveLength(REQUEST_LOG_MAX);
    expect(log[0]?.id).toBe(6);
    expect(log.at(-1)?.id).toBe(REQUEST_LOG_MAX + 5);
  });
});

describe('requestTarget', () => {
  it('drops query and fragment', () => {
    expect(requestTarget('https://h.com/a/b?q=1#x')).toBe('h.com/a/b');
    expect(requestTarget('not a url?q')).toBe('not a url');
  });
});

describe('timelineRows', () => {
  it('maps records in the span to bars per lane, cutting parts before the span', () => {
    const log = [
      rec(1, { queuedAt: 0, sentAt: 10, endedAt: 20 }), // ended before the span
      rec(2, { lane: 'Trade search', queuedAt: 40, sentAt: 60, endedAt: 70, status: 429 }),
      rec(3, { queuedAt: 90, sentAt: 90, endedAt: 100 }),
      rec(4, { queuedAt: 20, sentAt: 40, endedAt: 50, status: 500 }), // starts before the span
    ];
    const rows = timelineRows(log, 130, 100); // span [30, 130]
    expect(rows.map((r) => r.lane)).toEqual(['poe.ninja', 'Trade search']);
    const ninja = rows[0]?.bars.map(({ id, left, queued, sent, kind }) => ({
      id,
      left,
      queued,
      sent,
      kind,
    }));
    expect(ninja).toEqual([
      { id: 3, left: 60, queued: 0, sent: 10, kind: 'ok' },
      { id: 4, left: 0, queued: 10, sent: 10, kind: 'error' },
    ]);
    expect(rows[1]?.bars[0]).toMatchObject({ left: 10, queued: 20, sent: 10, kind: 'limited' });
  });

  it('a never-sent record is all queue', () => {
    const [row] = timelineRows(
      [rec(1, { queuedAt: 50, sentAt: null, endedAt: 60, status: null, error: 'rate-limited' })],
      100,
      100,
    );
    expect(row?.bars[0]).toMatchObject({ left: 50, queued: 10, sent: 0, kind: 'limited' });
  });
});
