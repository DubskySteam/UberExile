import type { ZodType } from 'zod';
import type { GameId } from '../../game';
import type { FetchLike } from '../../net';
import type { PricePoint, PriceQuote } from '../types';
import { NINJA_SITES } from './games';
import { exchangeOverviewSchema, stashOverviewSchema } from './ninja-schema';

// poe.ninja client. Pure: the app injects the rate-limited FetchLike and caches results.
// Which games it supports is in NINJA_SITES (games.ts).

/** Overviews served by `/exchange/...` (Currency and DivinationCard checked with curl; the rest not yet). */
export const NINJA_EXCHANGE_TYPES = [
  'Currency',
  'Fragment',
  'DivinationCard',
  'Scarab',
  'Fossil',
  'Resonator',
  'Essence',
  'Oil',
  'Tattoo',
  'Omen',
  'DeliriumOrb',
  'Artifact',
] as const;
/** Overviews served by `/stash/...` (UniqueArmour and SkillGem checked with curl; the rest not yet). */
export const NINJA_STASH_TYPES = [
  'UniqueArmour',
  'UniqueWeapon',
  'UniqueAccessory',
  'UniqueFlask',
  'UniqueJewel',
  'UniqueMap',
  'SkillGem',
  'Map',
] as const;
export type NinjaExchangeType = (typeof NINJA_EXCHANGE_TYPES)[number];
export type NinjaStashType = (typeof NINJA_STASH_TYPES)[number];
export type NinjaType = NinjaExchangeType | NinjaStashType;

export type NinjaErrorKind = 'unsupported-game' | 'http' | 'schema' | 'network';

/** Every failure of the client is one of these; callers never see a raw Zod/JSON error. */
export class NinjaError extends Error {
  constructor(
    readonly kind: NinjaErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'NinjaError';
  }
}

/** One priced entry, normalised across exchange and stash overviews. */
export interface NinjaEntry {
  /** Stable key: exchange id (`divine`) or stash `detailsId`. */
  id: string;
  /** poe.ninja page slug (`divine-orb`, `tabula-rasa-simple-robe`), when the overview has one. */
  detailsId?: string;
  name: string;
  baseType: string | null;
  variant: string | null;
  links: number | null;
  gemLevel: number | null;
  gemQuality: number | null;
  chaos: number;
  divine: number | null;
  /** Listing count (stash) or chaos trade volume (exchange) as a confidence signal. */
  listings: number | null;
  /** Last 7 days, % change vs the first day; null = no data that day. */
  sparkline: (number | null)[];
}

export interface NinjaOverview {
  game: GameId;
  league: string;
  type: NinjaType;
  /** Chaos per Divine Orb, when the response lets us derive it. */
  divineChaos: number | null;
  entries: NinjaEntry[];
  /** ISO time the snapshot was fetched. */
  fetchedAt: string;
}

export const isExchange = (t: NinjaType): t is NinjaExchangeType =>
  (NINJA_EXCHANGE_TYPES as readonly string[]).includes(t);

/** Overview API URL, or null when poe.ninja has no data for the game. */
export function ninjaOverviewUrl(game: GameId, league: string, type: NinjaType): string | null {
  const site = NINJA_SITES[game];
  if (!site) return null;
  const path = isExchange(type) ? 'exchange/current/overview' : 'stash/current/item/overview';
  return `${site.apiBase}/${path}?league=${encodeURIComponent(league)}&type=${type}`;
}

export function parseNinja<T>(schema: ZodType<T>, raw: unknown, what: string): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new NinjaError(
      'schema',
      `unexpected poe.ninja ${what} response: ${result.error.message}`,
    );
  }
  return result.data;
}

/**
 * Normalise a raw exchange overview. `rates.divine` is Divine per Chaos when `core.primary` is
 * `chaos` (always so far); any other primary leaves `divineChaos` null rather than guessing.
 */
export function parseExchangeOverview(raw: unknown): {
  entries: NinjaEntry[];
  divineChaos: number | null;
} {
  const data = parseNinja(exchangeOverviewSchema, raw, 'exchange overview');
  const names = new Map(data.items.map((i) => [i.id, i.name]));
  const details = new Map(data.items.map((i) => [i.id, i.detailsId]));
  const rate = data.core.primary === 'chaos' ? data.core.rates.divine : undefined;
  const divineChaos = rate && rate > 0 ? 1 / rate : null;
  const entries = data.lines.map(
    (l): NinjaEntry => ({
      id: l.id,
      detailsId: details.get(l.id),
      name: names.get(l.id) ?? l.id,
      baseType: null,
      variant: null,
      links: null,
      gemLevel: null,
      gemQuality: null,
      chaos: l.primaryValue,
      divine: divineChaos ? l.primaryValue / divineChaos : null,
      listings: l.volumePrimaryValue ?? null,
      sparkline: l.sparkline?.data ?? [],
    }),
  );
  return { entries, divineChaos };
}

/** Normalise a raw stash item overview; the divine rate comes from chaos/divine of the lines. */
export function parseStashOverview(raw: unknown): {
  entries: NinjaEntry[];
  divineChaos: number | null;
} {
  const data = parseNinja(stashOverviewSchema, raw, 'item overview');
  const entries = data.lines.map(
    (l): NinjaEntry => ({
      id: l.detailsId ?? String(l.id),
      detailsId: l.detailsId,
      name: l.name,
      baseType: l.baseType ?? null,
      variant: l.variant ?? null,
      links: l.links ?? null,
      gemLevel: l.gemLevel ?? null,
      gemQuality: l.gemQuality ?? null,
      chaos: l.chaosValue,
      divine: l.divineValue ?? null,
      listings: l.listingCount ?? null,
      sparkline: l.sparkLine?.data ?? [],
    }),
  );
  const ref = [...entries].sort((a, b) => b.chaos - a.chaos).find((e) => e.divine && e.divine > 0);
  const divineChaos = ref?.divine ? ref.chaos / ref.divine : null;
  return { entries, divineChaos };
}

/** GET one poe.ninja JSON document. Throws `NinjaError` (network / http / schema) on failure. */
export async function fetchNinjaJson(fetch: FetchLike, url: string): Promise<unknown> {
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch (e) {
    throw new NinjaError(
      'network',
      `poe.ninja unreachable: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  if (!res.ok) throw new NinjaError('http', `poe.ninja answered ${res.status}`, res.status);
  try {
    return await res.json();
  } catch {
    throw new NinjaError('schema', 'poe.ninja sent invalid JSON');
  }
}

/** Fetch one overview. Throws `NinjaError` for every failure. */
export async function fetchNinjaOverview(
  fetch: FetchLike,
  game: GameId,
  league: string,
  type: NinjaType,
  now: () => Date = () => new Date(),
): Promise<NinjaOverview> {
  const url = ninjaOverviewUrl(game, league, type);
  if (!url)
    throw new NinjaError('unsupported-game', `poe.ninja prices for ${game} are not supported yet`);
  const raw = await fetchNinjaJson(fetch, url);
  const parsed = isExchange(type) ? parseExchangeOverview(raw) : parseStashOverview(raw);
  return { game, league, type, ...parsed, fetchedAt: now().toISOString() };
}

export function toPriceQuote(entry: NinjaEntry, overview: NinjaOverview): PriceQuote {
  const divine = entry.divine ?? (overview.divineChaos ? entry.chaos / overview.divineChaos : null);
  return {
    game: overview.game,
    league: overview.league,
    chaos: entry.chaos,
    divine,
    listings: entry.listings,
    source: 'poe.ninja',
    updatedAt: overview.fetchedAt,
  };
}

/**
 * Daily prices for the last 7 days, derived from the sparkline (% change vs day 1, last = today).
 * Days without data are skipped. Longer history: `fetchNinjaHistory` (ninja-history.ts).
 */
export function sparklinePoints(entry: NinjaEntry, today: Date): PricePoint[] {
  const data = entry.sparkline;
  const last = data.at(-1);
  if (data.length === 0 || last === null || last === undefined || last <= -100) return [];
  const base = entry.chaos / (1 + last / 100);
  const points: PricePoint[] = [];
  data.forEach((pct, i) => {
    if (pct === null) return;
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - (data.length - 1 - i));
    points.push({ date: day.toISOString().slice(0, 10), chaos: base * (1 + pct / 100) });
  });
  return points;
}
