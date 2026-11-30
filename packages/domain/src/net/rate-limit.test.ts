import { describe, expect, it } from 'vitest';
import { getter } from '../test-utils/http';
import { parseRateLimitHeaders, parseRetryAfter, RateLimiter, routeKey } from './index';

// Header values are synthetic (incl. an Account rule), shaped like the real headers below.
const SEARCH_HEADERS = {
  'X-Rate-Limit-Policy': 'trade-search-request-limit',
  'X-Rate-Limit-Rules': 'Account,Ip',
  'X-Rate-Limit-Account': '3:5:60',
  'X-Rate-Limit-Account-State': '1:5:0',
  'X-Rate-Limit-Ip': '8:10:60,15:60:300',
  'X-Rate-Limit-Ip-State': '1:10:0,1:60:0',
};

// Captured from a live anonymous PoE1 trade search on 2026-11-21.
const LIVE_SEARCH_HEADERS = {
  'X-Rate-Limit-Policy': 'trade-search-request-limit',
  'X-Rate-Limit-Rules': 'Ip',
  'X-Rate-Limit-Ip': '5:10:60,15:60:300,30:300:1800,600:21600:3600',
  'X-Rate-Limit-Ip-State': '1:10:0,1:60:0,1:300:0,1:21600:0',
};

describe('parseRateLimitHeaders', () => {
  it('parses the live anonymous trade search headers', () => {
    const info = parseRateLimitHeaders(getter(LIVE_SEARCH_HEADERS));
    expect(info?.policy).toBe('trade-search-request-limit');
    expect(info?.rules.map((r) => r.name)).toEqual(['Ip']);
    expect(info?.rules[0]?.windows).toHaveLength(4);
    expect(info?.rules[0]?.windows[3]).toEqual({ maxHits: 600, period: 21600, penalty: 3600 });
  });

  it('parses policy, rules, windows and state', () => {
    const info = parseRateLimitHeaders(getter(SEARCH_HEADERS));
    expect(info?.policy).toBe('trade-search-request-limit');
    expect(info?.rules.map((r) => r.name)).toEqual(['Account', 'Ip']);
    expect(info?.rules[1]?.windows).toEqual([
      { maxHits: 8, period: 10, penalty: 60 },
      { maxHits: 15, period: 60, penalty: 300 },
    ]);
    expect(info?.rules[1]?.state).toEqual([
      { hits: 1, period: 10, activePenalty: 0 },
      { hits: 1, period: 60, activePenalty: 0 },
    ]);
  });

  it('returns null without rules and skips malformed triples', () => {
    expect(parseRateLimitHeaders(getter({}))).toBeNull();
    const info = parseRateLimitHeaders(
      getter({
        'X-Rate-Limit-Rules': 'ip',
        'X-Rate-Limit-Ip': '5:10:60,bad,1:2',
        'x-rate-limit-ip-state': '',
      }),
    );
    expect(info?.policy).toBeNull();
    expect(info?.rules[0]?.windows).toEqual([{ maxHits: 5, period: 10, penalty: 60 }]);
    expect(info?.rules[0]?.state).toEqual([]);
  });

  it('parses integer Retry-After only', () => {
    expect(parseRetryAfter(' 12 ')).toBe(12);
    expect(parseRetryAfter('Wed, 21 Oct 2015 07:28:00 GMT')).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
  });
});

describe('RateLimiter', () => {
  it('waits before a window is exceeded, based on own sends', () => {
    const l = new RateLimiter([{ maxHits: 2, period: 10, penalty: 0 }]);
    l.recordSend(0);
    expect(l.delayMs(100)).toBe(0);
    l.recordSend(1000);
    expect(l.delayMs(2000)).toBe(8000); // first send ages out at 10 000
    expect(l.delayMs(10_001)).toBe(0);
  });

  it('respects server-reported hits (other clients on the same IP)', () => {
    const l = new RateLimiter();
    const info = parseRateLimitHeaders(
      getter({
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': '5:10:60',
        'X-Rate-Limit-Ip-State': '4:10:0',
      }),
    );
    if (!info) throw new Error('no info');
    l.update(info, 0);
    expect(l.delayMs(0)).toBe(0); // 4 of 5 used
    l.recordSend(0);
    expect(l.delayMs(500)).toBe(9500);
  });

  it('blocks for an active penalty and for 429 Retry-After', () => {
    const l = new RateLimiter();
    const info = parseRateLimitHeaders(
      getter({
        'X-Rate-Limit-Rules': 'Ip',
        'X-Rate-Limit-Ip': '5:10:60',
        'X-Rate-Limit-Ip-State': '6:10:60',
      }),
    );
    if (!info) throw new Error('no info');
    l.update(info, 0);
    expect(l.delayMs(0)).toBe(60_000);
    const l2 = new RateLimiter();
    l2.onTooManyRequests(30, null, 1000);
    expect(l2.delayMs(1000)).toBe(30_000);
    const l3 = new RateLimiter();
    l3.onTooManyRequests(null, null, 0);
    expect(l3.delayMs(0)).toBe(60_000);
  });
});

it('ignores windows with maxHits 0 instead of waiting forever', () => {
  const l = new RateLimiter([{ maxHits: 0, period: 10, penalty: 0 }]);
  l.recordSend(0);
  expect(l.delayMs(0)).toBe(0);
});

describe('routeKey', () => {
  it('drops the last path segment and the query', () => {
    expect(routeKey('https://www.pathofexile.com/api/trade/search/Standard')).toBe(
      'www.pathofexile.com/api/trade/search',
    );
    expect(routeKey('https://poe.ninja/api/data/itemoverview?league=X&type=Map')).toBe(
      'poe.ninja/api/data',
    );
  });
});
