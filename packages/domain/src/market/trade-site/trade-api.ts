import { z } from 'zod';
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
    /** The site's own reason, e.g. `Unknown stat provided: pseudo.pseudo_total_attack_speed`. */
    readonly detail?: string,
  ) {
    super(message);
    this.name = 'TradeError';
  }
}

type Init = Parameters<FetchLike>[1];

/** Error body of a refused request: `{"error":{"code":2,"message":"Unknown stat provided: …"}}`. */
const ErrorBodySchema = z.object({ error: z.object({ message: z.string().min(1) }) });

/** The site's reason from an error response, or undefined when the body has none. */
async function errorDetail(res: Awaited<ReturnType<FetchLike>>): Promise<string | undefined> {
  try {
    const body = ErrorBodySchema.safeParse(JSON.parse(await res.text()));
    return body.success ? body.data.error.message.slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
}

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
  if (!res.ok) {
    const detail = await errorDetail(res);
    const reason = detail ? `: ${detail}` : '';
    throw new TradeError('http', `trade site answered ${res.status}${reason}`, res.status, detail);
  }
  try {
    return await res.json();
  } catch {
    throw new TradeError('schema', 'trade site sent invalid JSON');
  }
}
