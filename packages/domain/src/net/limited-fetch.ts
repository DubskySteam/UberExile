import type { FetchLike, FetchLikeResponse } from './fetch-like';
import { laneLabel } from './lane-labels';
import {
  type LimiterStatus,
  parseRateLimitHeaders,
  parseRetryAfter,
  RateLimiter,
  type RateLimitWindow,
} from './rate-limit';
import { type RequestRecord, requestTarget } from './request-log';

// Rate-limited, queueing FetchLike. Pure: fetch, clock and sleep are injected.
// One limiter per host + policy (per route until the server names a policy). Requests sharing a
// limiter run one at a time, so each sees the server state of the previous response.

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export interface LimitedFetchOptions {
  fetch: FetchLike;
  clock: Clock;
  /** Headers added to every request (e.g. User-Agent). Per-request headers win. */
  headers?: Record<string, string>;
  /** Limits for routes whose responses carry no rate-limit headers (e.g. poe.ninja). */
  defaultWindows?: RateLimitWindow[];
  /** Automatic retries after a 429 (each waits for Retry-After). Default 1 for GET, 0 otherwise. */
  maxRetries?: number;
  /** Fail with RateLimitedError instead of waiting longer than this. Default 2 min. */
  maxWaitMs?: number;
  /** Called after every queue, wait, send and response, e.g. to refresh a status view. */
  onChange?: () => void;
  /** Called once per finished attempt, for the request timeline. Must not throw. */
  onRequest?: (record: RequestRecord) => void;
}

/** What `send` learns about one attempt, for its RequestRecord. */
interface Attempt {
  queuedAt: number;
  sentAt: number | null;
  lane: string;
}

/** One limiter lane for display. */
export interface LaneStatus extends LimiterStatus {
  key: string;
  host: string;
  /** Server policy, once a response named one. */
  policy: string | null;
  /** Route key while no policy is known (`host/path`), else null. */
  route: string | null;
  /** Short name for people: "Trade search", "poe.ninja", ... */
  label: string;
  /** Requests queued or in flight on this lane. */
  pending: number;
  /** A request is sleeping for the limiter right now. */
  waiting: boolean;
  /** Clock time of the last 429, if any. */
  last429At: number | null;
}

/** The limited fetch plus a status snapshot of its lanes. */
export type LimitedFetch = FetchLike & { status(): LaneStatus[] };

/** Polite default for APIs without rate-limit headers: 10 requests per 10 s. */
export const DEFAULT_WINDOWS: RateLimitWindow[] = [{ maxHits: 10, period: 10, penalty: 0 }];

/** Longest a queued request waits before failing with RateLimitedError. */
export const DEFAULT_MAX_WAIT_MS = 120_000;

/** Thrown instead of waiting longer than `maxWaitMs` (e.g. an hour-long GGG penalty). */
export class RateLimitedError extends Error {
  constructor(readonly waitMs: number) {
    super(`rate limited, retry in ${Math.ceil(waitMs / 1000)} s`);
    this.name = 'RateLimitedError';
  }
}

/**
 * Route key used until the server names a policy: host + path without its last segment, so
 * `/api/trade/search/Standard` and `/api/trade/search/Hardcore` share `/api/trade/search`.
 */
export function routeKey(url: string): string {
  const u = new URL(url);
  const path = u.pathname.replace(/\/+$/, '');
  return `${u.host}${path.slice(0, path.lastIndexOf('/'))}`;
}

interface Lane {
  key: string;
  host: string;
  policy: string | null;
  route: string | null;
  pending: number;
  waiting: boolean;
  last429At: number | null;
  limiter: RateLimiter;
  /** Mutex: resolves when the request currently holding this lane has finished. */
  tail: Promise<void>;
}

type Init = Parameters<FetchLike>[1];

export function createLimitedFetch(opts: LimitedFetchOptions): LimitedFetch {
  const { fetch, clock } = opts;
  const maxWaitMs = opts.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const lanes = new Map<string, Lane>();
  const policyByRoute = new Map<string, string>();
  // A status view must never affect requests: a throwing listener is ignored.
  const changed = () => {
    try {
      opts.onChange?.();
    } catch {
      // ignored on purpose
    }
  };
  let nextId = 1;
  const record = (
    a: Attempt,
    url: string,
    method: string,
    retry: boolean,
    res: { status: number | null; error: RequestRecord['error'] },
  ) => {
    try {
      opts.onRequest?.({
        id: nextId++,
        method,
        target: requestTarget(url),
        lane: a.lane,
        queuedAt: a.queuedAt,
        sentAt: a.sentAt,
        endedAt: clock.now(),
        retry,
        ...res,
      });
    } catch {
      // A timeline view must never affect requests either.
    }
  };
  const label = (l: Lane) => laneLabel(l.host, l.policy, l.route);

  function lane(key: string, url: string): Lane {
    let l = lanes.get(key);
    if (!l) {
      const policy = policyByRoute.get(routeKey(url)) ?? null;
      l = {
        key,
        host: new URL(url).host,
        policy,
        route: policy ? null : routeKey(url),
        pending: 0,
        waiting: false,
        last429At: null,
        limiter: new RateLimiter(opts.defaultWindows ?? DEFAULT_WINDOWS),
        tail: Promise.resolve(),
      };
      lanes.set(key, l);
    }
    return l;
  }

  function laneKey(url: string): string {
    const route = routeKey(url);
    const policy = policyByRoute.get(route);
    return policy ? `${new URL(url).host}|policy:${policy}` : `${route}|route`;
  }

  /** Lock the lane this URL maps to; re-resolve if a policy was learned while waiting. */
  async function acquire(url: string): Promise<{ lane: Lane; release: () => void }> {
    for (;;) {
      const key = laneKey(url);
      const l = lane(key, url);
      const prev = l.tail;
      let unlock = () => {};
      l.tail = new Promise<void>((r) => {
        unlock = r;
      });
      l.pending++;
      changed();
      await prev;
      const release = () => {
        l.pending--;
        unlock();
        changed();
      };
      if (laneKey(url) === key) return { lane: l, release };
      release();
    }
  }

  async function send(l: Lane, url: string, init: Init, a: Attempt): Promise<FetchLikeResponse> {
    a.lane = label(l);
    for (let wait = l.limiter.delayMs(clock.now()); wait > 0; ) {
      if (wait > maxWaitMs) throw new RateLimitedError(wait);
      l.waiting = true;
      changed();
      try {
        await clock.sleep(wait);
      } finally {
        l.waiting = false;
      }
      wait = l.limiter.delayMs(clock.now());
    }
    a.sentAt = clock.now();
    l.limiter.recordSend(a.sentAt);
    changed();
    const res = await fetch(url, init);
    const now = clock.now();
    const info = parseRateLimitHeaders((n) => res.headers.get(n));
    let target = l;
    if (info?.policy && policyByRoute.get(routeKey(url)) !== info.policy) {
      // First response naming a policy: later requests on this route use that policy's lane.
      policyByRoute.set(routeKey(url), info.policy);
      target = lane(laneKey(url), url);
      target.limiter.recordSend(now);
    }
    if (info) target.limiter.update(info, now);
    a.lane = label(target);
    if (res.status === 429) {
      target.limiter.onTooManyRequests(parseRetryAfter(res.headers.get('retry-after')), info, now);
      target.last429At = now;
    }
    changed();
    return res;
  }

  function status(): LaneStatus[] {
    const now = clock.now();
    const out: LaneStatus[] = [];
    for (const l of lanes.values()) {
      // A route lane is replaced by its policy lane once the server named one.
      if (l.route && policyByRoute.has(l.route) && l.pending === 0) continue;
      out.push({
        ...l.limiter.status(now),
        key: l.key,
        host: l.host,
        policy: l.policy,
        route: l.route,
        label: label(l),
        pending: l.pending,
        waiting: l.waiting,
        last429At: l.last429At,
      });
    }
    return out;
  }

  const limited: FetchLike = async (url, init) => {
    const headers = { ...opts.headers, ...init?.headers };
    const method = (init?.method ?? 'GET').toUpperCase();
    const isGet = method === 'GET';
    // POSTs (trade searches) are not retried automatically after a penalty.
    const maxRetries = opts.maxRetries ?? (isGet ? 1 : 0);
    for (let attempt = 0; ; attempt++) {
      const a: Attempt = { queuedAt: clock.now(), sentAt: null, lane: '' };
      const { lane: l, release } = await acquire(url);
      try {
        const res = await send(l, url, { ...init, headers }, a);
        record(a, url, method, attempt > 0, { status: res.status, error: null });
        if (res.status !== 429 || attempt >= maxRetries) return res;
      } catch (e) {
        const error = e instanceof RateLimitedError ? 'rate-limited' : 'network';
        record(a, url, method, attempt > 0, { status: null, error });
        throw e;
      } finally {
        release();
      }
    }
  };
  return Object.assign(limited, { status });
}
