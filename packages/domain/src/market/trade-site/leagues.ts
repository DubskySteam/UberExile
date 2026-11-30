import type { GameId } from '../../game';
import type { FetchLike } from '../../net';

// Trade leagues (endpoint checked on 2026-11-21).
// `GET {base}/data/leagues` → `{ result: [{ id, realm, text }] }`, all realms mixed. There is no
// temporary/hardcore flag, so both are derived from the id.

export const TRADE_API_BASE: Record<GameId, string> = {
  poe1: 'https://www.pathofexile.com/api/trade',
  poe2: 'https://www.pathofexile.com/api/trade2',
};

/** PC realm per game (PoE1 also lists `xbox` / `sony`). */
const PC_REALM: Record<GameId, string> = { poe1: 'pc', poe2: 'poe2' };

export const STANDARD_LEAGUE = 'Standard';
const PERMANENT = new Set(['Standard', 'Hardcore', 'Ruthless', 'Hardcore Ruthless']);

export const LEAGUE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface TradeLeague {
  id: string;
  text: string;
}

export function isPermanentLeague(id: string): boolean {
  return PERMANENT.has(id);
}

/** Naming is inconsistent ("Hardcore Covens" vs "HC Ruthless Covens"). */
const HARDCORE_PREFIX = /^(Hardcore|HC)\b\s*/;

export function isHardcoreLeague(id: string): boolean {
  return HARDCORE_PREFIX.test(id);
}

/** `Hardcore Covens` → `Covens`, `HC Ruthless Covens` → `Ruthless Covens`, `Hardcore` → ``. */
export function stripHardcorePrefix(id: string): string {
  return id.replace(HARDCORE_PREFIX, '').trim();
}

export function isRuthlessLeague(id: string): boolean {
  return /\bRuthless\b/.test(id);
}

/** Response body → PC leagues of `game`, in API order. Malformed entries are dropped. */
export function parseTradeLeagues(game: GameId, json: unknown): TradeLeague[] {
  const result = (json as { result?: unknown } | null)?.result;
  if (!Array.isArray(result)) return [];
  const out: TradeLeague[] = [];
  for (const e of result) {
    if (typeof e !== 'object' || e === null) continue;
    const { id, realm, text } = e as Record<string, unknown>;
    if (typeof id !== 'string' || !id || realm !== PC_REALM[game]) continue;
    out.push({ id, text: typeof text === 'string' && text ? text : id });
  }
  return out;
}

/** Current temporary softcore (non-Ruthless) league, else Standard. */
export function pickDefaultLeague(leagues: readonly TradeLeague[]): string {
  const temp = leagues.find(
    (l) => !isPermanentLeague(l.id) && !isHardcoreLeague(l.id) && !isRuthlessLeague(l.id),
  );
  return temp?.id ?? STANDARD_LEAGUE;
}

/**
 * League to use: the user's choice while it still exists (or when no list is known yet),
 * otherwise the default. A chosen league that ended falls back instead of breaking searches.
 */
export function resolveLeague(selected: string | null, leagues: readonly TradeLeague[]): string {
  if (selected && (leagues.length === 0 || leagues.some((l) => l.id === selected))) {
    return selected;
  }
  return pickDefaultLeague(leagues);
}

export function isLeagueCacheFresh(fetchedAt: number, now: number): boolean {
  return now >= fetchedAt && now - fetchedAt < LEAGUE_CACHE_TTL_MS;
}

/** Fetches the trade league list. Throws on HTTP errors or an empty/unknown body. */
export async function fetchTradeLeagues(fetch: FetchLike, game: GameId): Promise<TradeLeague[]> {
  const res = await fetch(`${TRADE_API_BASE[game]}/data/leagues`);
  if (!res.ok) throw new Error(`trade leagues: HTTP ${res.status}`);
  const leagues = parseTradeLeagues(game, await res.json());
  if (leagues.length === 0) throw new Error('trade leagues: empty or unknown response');
  return leagues;
}
