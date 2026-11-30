// GGG-style rate limiting. Pure: callers pass `now` (ms) explicitly.
// Headers read: `X-Rate-Limit-Policy`, `X-Rate-Limit-Rules: Account,Ip`,
// `X-Rate-Limit-<Rule>: maxHits:period:penalty,...`, `X-Rate-Limit-<Rule>-State: hits:period:activePenalty,...`.
// Limits are dynamic, so nothing is hard-coded: the limiter learns them from each response.

export type HeaderGetter = (name: string) => string | null;

export interface RateLimitWindow {
  maxHits: number;
  /** Window length in seconds. */
  period: number;
  /** Lockout in seconds when the window is exceeded. */
  penalty: number;
}

export interface RateLimitWindowState {
  hits: number;
  period: number;
  /** Seconds of lockout still active (0 = none). */
  activePenalty: number;
}

export interface RateLimitRule {
  name: string;
  windows: RateLimitWindow[];
  state: RateLimitWindowState[];
}

export interface RateLimitInfo {
  policy: string | null;
  rules: RateLimitRule[];
}

function parseTriples(value: string | null): [number, number, number][] {
  if (!value) return [];
  const out: [number, number, number][] = [];
  for (const part of value.split(',')) {
    const nums = part.trim().split(':').map(Number);
    if (nums.length === 3 && nums.every((n) => Number.isFinite(n) && n >= 0)) {
      out.push(nums as [number, number, number]);
    }
  }
  return out;
}

/** Parses the rate-limit headers of one response. `null` when the response carries none. */
export function parseRateLimitHeaders(get: HeaderGetter): RateLimitInfo | null {
  const ruleNames = (get('x-rate-limit-rules') ?? '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  if (ruleNames.length === 0) return null;
  const rules: RateLimitRule[] = ruleNames.map((name) => ({
    name,
    windows: parseTriples(get(`x-rate-limit-${name}`)).map(([maxHits, period, penalty]) => ({
      maxHits,
      period,
      penalty,
    })),
    state: parseTriples(get(`x-rate-limit-${name}-state`)).map(([hits, period, activePenalty]) => ({
      hits,
      period,
      activePenalty,
    })),
  }));
  return { policy: get('x-rate-limit-policy')?.trim() || null, rules };
}

/** `Retry-After` in seconds (integer form). HTTP-date form is not used by GGG, so it is ignored. */
export function parseRetryAfter(value: string | null): number | null {
  if (!value || !/^\s*\d+\s*$/.test(value)) return null;
  return Number(value);
}

export interface WindowUsage {
  maxHits: number;
  /** Seconds. */
  period: number;
  /** Hits counted in the window now (own sends or the last server count, whichever is higher). */
  used: number;
}

export interface LimiterStatus {
  /** Milliseconds until the next request may be sent (0 = now). */
  waitMs: number;
  /** Part of `waitMs` that is a server penalty or 429 lockout. */
  penaltyMs: number;
  windows: WindowUsage[];
}

interface TrackedWindow extends RateLimitWindow {
  /** Hits the server reported for this window, and when. */
  serverHits: number;
  serverAt: number;
}

/** Fallback lockout after a 429 without `Retry-After` or penalty info. */
const DEFAULT_429_WAIT_S = 60;

/**
 * Client-side mirror of one server policy. Waits *before* a window is full, because GGG
 * penalises the IP once a limit is exceeded. Combines our own send times with the hit counts
 * the server reports (other tools on the same IP/account count too).
 */
export class RateLimiter {
  private windows: TrackedWindow[];
  private sends: number[] = [];
  private blockedUntil = 0;

  /** `defaults` apply until (and unless) a response carries rate-limit headers. */
  constructor(defaults: RateLimitWindow[] = []) {
    this.windows = defaults.map((w) => ({ ...w, serverHits: 0, serverAt: 0 }));
  }

  /** Milliseconds to wait before the next request may be sent (0 = now). */
  delayMs(now: number): number {
    let wait = Math.max(0, this.blockedUntil - now);
    for (const w of this.windows) {
      if (w.maxHits <= 0 || w.period <= 0) continue; // degenerate window: nothing sensible to wait for
      const span = w.period * 1000;
      const inWindow = this.sends.filter((t) => t > now - span);
      if (inWindow.length >= w.maxHits) {
        // Wait until enough of our own sends age out to get one slot back.
        const oldest = inWindow[inWindow.length - w.maxHits] ?? now;
        wait = Math.max(wait, oldest + span - now);
      }
      // The server snapshot is held for a whole window after it was taken (conservative: we
      // can't know when its hits age out, and our older sends were folded into it by update()).
      if (w.serverAt > now - span) {
        const sinceServer = this.sends.filter((t) => t >= w.serverAt).length;
        if (w.serverHits + sinceServer >= w.maxHits) wait = Math.max(wait, w.serverAt + span - now);
      }
    }
    return wait;
  }

  /** Snapshot for display. Never changes the limiter state. */
  status(now: number): LimiterStatus {
    const windows = this.windows
      .filter((w) => w.maxHits > 0 && w.period > 0)
      .map((w) => {
        const span = w.period * 1000;
        const own = this.sends.filter((t) => t > now - span).length;
        const server =
          w.serverAt > now - span
            ? w.serverHits + this.sends.filter((t) => t >= w.serverAt).length
            : 0;
        return { maxHits: w.maxHits, period: w.period, used: Math.max(own, server) };
      });
    return {
      waitMs: this.delayMs(now),
      penaltyMs: Math.max(0, this.blockedUntil - now),
      windows,
    };
  }

  recordSend(now: number): void {
    this.sends.push(now);
    const longest = Math.max(0, ...this.windows.map((w) => w.period)) * 1000;
    this.sends = this.sends.filter((t) => t > now - longest);
  }

  /** Apply the headers of a response received at `now`. */
  update(info: RateLimitInfo, now: number): void {
    const windows: TrackedWindow[] = [];
    for (const rule of info.rules) {
      for (const w of rule.windows) {
        const s = rule.state.find((st) => st.period === w.period);
        windows.push({ ...w, serverHits: s?.hits ?? 0, serverAt: s ? now : 0 });
        if (s && s.activePenalty > 0) this.block(now + s.activePenalty * 1000);
      }
    }
    if (windows.length > 0) {
      this.windows = windows;
      // The server state now accounts for every send up to `now`.
      this.sends = this.sends.filter((t) => t > now);
    }
  }

  /** Handle a 429. Waits for `Retry-After`, else the largest active penalty, else a default. */
  onTooManyRequests(retryAfterS: number | null, info: RateLimitInfo | null, now: number): void {
    const penalty = Math.max(
      0,
      ...(info?.rules ?? []).flatMap((r) => r.state.map((s) => s.activePenalty)),
    );
    const seconds = retryAfterS ?? (penalty > 0 ? penalty : DEFAULT_429_WAIT_S);
    this.block(now + seconds * 1000);
  }

  private block(until: number): void {
    this.blockedUntil = Math.max(this.blockedUntil, until);
  }
}
