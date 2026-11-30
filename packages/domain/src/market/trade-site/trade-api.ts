import type { FetchLike } from '../../net';
import { RateLimitedError } from '../../net';

// Shared request helper and error type for the official trade API. The injected fetch is the app's limited fetch.

export type TradeErrorKind = 'unsupported-game' | 'http' | 'schema' | 'network' | 'rate-limited';

/** Every failure of the trade clients is one of these; callers never see a raw Zod/JSON error. */
export class TradeError extends Error {
  constructor(
    readonly kind: TradeErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'TradeError';
  }
}

type Init = Parameters<FetchLike>[1];

/** One trade API JSON request. Throws `TradeError` for every failure. */
export async function tradeJson(fetch: FetchLike, url: string, init?: Init): Promise<unknown> {
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await fetch(url, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    });
  } catch (e) {
    if (e instanceof RateLimitedError) throw new TradeError('rate-limited', e.message);
    throw new TradeError(
      'network',
      `trade site unreachable: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  if (res.status === 429) throw new TradeError('rate-limited', 'trade site rate limit hit', 429);
  if (!res.ok) throw new TradeError('http', `trade site answered ${res.status}`, res.status);
  try {
    return await res.json();
  } catch {
    throw new TradeError('schema', 'trade site sent invalid JSON');
  }
}
