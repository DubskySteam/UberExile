import { z } from 'zod';
import type { GameId } from '../../game';
import type { ItemRarity, ParsedItem } from '../../item';
import type { FetchLike } from '../../net';
import { TRADE_SITE_SUPPORT } from './games';
import { TRADE_API_BASE } from './leagues';
import { TradeError, tradeJson } from './trade-api';
import { withPseudoRows } from './trade-pseudo';
import type { TradeStatFilter, TradeStatIndex } from './trade-stats';

// Official trade search and fetch (both checked on 2026-11-26). Pure apart from the injected
// (rate-limited) fetch.

/** The API takes at most 10 ids per fetch. */
export const TRADE_FETCH_MAX = 10;

/** One stat row of a search (from `tradeFiltersFor`, edited by the user). */
export interface TradeFilterInput {
  statId: string;
  enabled: boolean;
  min: number | null;
  max?: number | null;
}

export interface TradeQueryOptions {
  /**
   * Only listings you can buy now (default true): instant buyout, or in person from an online
   * seller. False searches every status.
   */
  online?: boolean;
  /** Restrict to the item's base type (default true). Never for magic items (affixes in the line). */
  matchBase?: boolean;
  /** Trade `type_filters.category` id; null or missing = any. */
  category?: string | null;
  /** Item level at least this (`misc_filters.ilvl.min`); null/missing = any. */
  ilvlMin?: number | null;
  /** Level requirement at most this (`req_filters.lvl.max`); null/missing = any. */
  reqLevelMax?: number | null;
}

type MinMax = { min?: number; max?: number };
/** `ilvl` sits here in PoE2 and in `misc_filters` in PoE1 (see TRADE_SITE_SUPPORT). */
type TypeFilters = { rarity?: { option: string }; category?: { option: string }; ilvl?: MinMax };

/**
 * Trade `status.option` ids (checked against `/data/filters` on 2026-12-04): `available` =
 * "Instant Buyout and In Person", `securable` = instant buyout only, `online` = in person from
 * an online seller, `onlineleague` = the same but in the league, `any` = every listing.
 */
export type TradeStatus = 'available' | 'securable' | 'online' | 'onlineleague' | 'any';

/** Default status: merchant-tab listings sell while their owner is offline, so `online` misses most. */
export const BUYABLE_STATUS: TradeStatus = 'available';

/** Search body for `POST /search/{league}`; also valid as the `?q=` of a trade page link. */
export interface TradeQuery {
  query: {
    status: { option: TradeStatus };
    /** Unique name; uniques are searched by name + base. */
    name?: string;
    type?: string;
    stats: { type: 'and'; filters: { id: string; value?: { min?: number; max?: number } }[] }[];
    filters?: {
      type_filters?: { filters: TypeFilters };
      misc_filters?: { filters: { ilvl: MinMax } };
      req_filters?: { filters: { lvl: MinMax } };
    };
  };
  sort: { price: 'asc' };
}

export interface TradeSearch {
  /** Search id, needed by the fetch and by the trade page URL. */
  id: string;
  /** Item ids, cheapest first (the API returns up to 100). */
  ids: string[];
  total: number;
}

export interface TradePrice {
  amount: number;
  /** Trade currency id: `chaos`, `divine`, ... */
  currency: string;
  /** `~price` / `~b/o`. */
  type: string;
}

export interface TradeListing {
  id: string;
  price: TradePrice | null;
  account: string;
  character: string | null;
  online: boolean;
  /** ISO timestamp the listing was indexed. */
  indexed: string;
  /** Seller-language whisper template; null when the listing has none. */
  whisper: string | null;
}

export interface TradePriceSummary {
  /** Listings whose price converts to chaos. */
  priced: number;
  minChaos: number | null;
  medianChaos: number | null;
}

/** Item rarity → trade `rarity` option. */
const RARITY_OPTION: Partial<Record<ItemRarity, string>> = {
  Unique: 'unique',
  Rare: 'rare',
  Magic: 'magic',
  Normal: 'normal',
};

const SearchSchema = z.object({ id: z.string(), result: z.array(z.string()), total: z.number() });

const ListingSchema = z.object({
  id: z.string(),
  listing: z.object({
    indexed: z.string(),
    price: z
      .object({ amount: z.number(), currency: z.string(), type: z.string() })
      .nullish()
      .catch(null),
    account: z.object({
      name: z.string(),
      lastCharacterName: z.string().nullish(),
      online: z.unknown().optional(),
    }),
    whisper: z.string().nullish(),
  }),
});
// A listing that fails its own schema is dropped instead of failing the whole fetch.
const FetchSchema = z.object({ result: z.array(z.unknown()) });

const finite = (n: number | null | undefined): n is number => n != null && Number.isFinite(n);

/** Search body: scope (base / category / rarity / ilvl / req level) + every enabled stat row. */
export function buildTradeQuery(
  item: ParsedItem,
  filters: readonly TradeFilterInput[],
  opts: TradeQueryOptions = {},
): TradeQuery {
  const stats = filters
    .filter((f) => f.enabled)
    .map((f) => {
      const value: { min?: number; max?: number } = {};
      if (f.min !== null && Number.isFinite(f.min)) value.min = f.min;
      if (f.max !== null && f.max !== undefined && Number.isFinite(f.max)) value.max = f.max;
      return Object.keys(value).length > 0 ? { id: f.statId, value } : { id: f.statId };
    });
  const rarity = item.rarity ? RARITY_OPTION[item.rarity] : undefined;
  const query: TradeQuery['query'] = {
    status: { option: opts.online === false ? 'any' : BUYABLE_STATUS },
    stats: [{ type: 'and', filters: stats }],
  };
  if (item.rarity === 'Unique' && item.name) query.name = item.name;
  if (opts.matchBase !== false && item.rarity !== 'Magic' && item.baseType)
    query.type = item.baseType;
  const scope: NonNullable<TradeQuery['query']['filters']> = {};
  const type: TypeFilters = {};
  if (rarity) type.rarity = { option: rarity };
  if (opts.category) type.category = { option: opts.category };
  const ilvlInType = TRADE_SITE_SUPPORT[item.game].ilvlFilterGroup === 'type_filters';
  if (finite(opts.ilvlMin) && ilvlInType) type.ilvl = { min: opts.ilvlMin };
  if (Object.keys(type).length > 0) scope.type_filters = { filters: type };
  if (finite(opts.ilvlMin) && !ilvlInType)
    scope.misc_filters = { filters: { ilvl: { min: opts.ilvlMin } } };
  if (finite(opts.reqLevelMax)) scope.req_filters = { filters: { lvl: { max: opts.reqLevelMax } } };
  if (Object.keys(scope).length > 0) query.filters = scope;
  return { query, sort: { price: 'asc' } };
}

function requireItemSearch(game: GameId): void {
  if (!TRADE_SITE_SUPPORT[game].itemSearch)
    throw new TradeError('unsupported-game', `trade search for ${game} is not supported yet`);
}

/** ONE `POST /search/{league}` request. Throws `TradeError`. */
export async function searchTrade(
  fetch: FetchLike,
  game: GameId,
  league: string,
  query: TradeQuery,
): Promise<TradeSearch> {
  requireItemSearch(game);
  const raw = await tradeJson(
    fetch,
    `${TRADE_API_BASE[game]}/search/${encodeURIComponent(league)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    },
  );
  const parsed = SearchSchema.safeParse(raw);
  if (!parsed.success) throw new TradeError('schema', 'unexpected trade search response');
  return { id: parsed.data.id, ids: parsed.data.result, total: parsed.data.total };
}

/** ONE `GET /fetch/{ids}` request for the first `count` (≤10) results. No ids → no request. */
export async function fetchTradeListings(
  fetch: FetchLike,
  game: GameId,
  search: TradeSearch,
  count = TRADE_FETCH_MAX,
): Promise<TradeListing[]> {
  requireItemSearch(game);
  const ids = search.ids.slice(0, Math.max(0, Math.min(count, TRADE_FETCH_MAX)));
  if (ids.length === 0) return [];
  const url = `${TRADE_API_BASE[game]}/fetch/${ids.map(encodeURIComponent).join(',')}?query=${encodeURIComponent(search.id)}`;
  const parsed = FetchSchema.safeParse(await tradeJson(fetch, url));
  if (!parsed.success) throw new TradeError('schema', 'unexpected trade fetch response');
  return parsed.data.result.flatMap((entry) => {
    const one = ListingSchema.safeParse(entry);
    if (!one.success) return [];
    const { listing } = one.data;
    return [
      {
        id: one.data.id,
        price: listing.price ?? null,
        account: listing.account.name,
        character: listing.account.lastCharacterName ?? null,
        online: listing.account.online != null,
        indexed: listing.indexed,
        whisper: listing.whisper ?? null,
      },
    ];
  });
}

/** Price in chaos: chaos as is, divine via the given rate; other currencies → null. */
/** Chaos per one unit of a trade currency, by trade currency id (`divine`, `alch`, ...). */
export type ChaosRates = Readonly<Record<string, number>>;

/**
 * Rates from a poe.ninja Currency exchange overview. Its line ids are the trade site's currency
 * ids (`alch`, `exalted`, `divine`, ...), so listings in any of them convert to chaos.
 */
export function chaosRates(
  entries: readonly { id: string; chaos: number }[],
  divineChaos: number | null,
): ChaosRates {
  const rates: Record<string, number> = {};
  for (const e of entries) if (Number.isFinite(e.chaos) && e.chaos > 0) rates[e.id] = e.chaos;
  if (divineChaos && divineChaos > 0) rates.divine = divineChaos;
  rates.chaos = 1;
  return rates;
}

/** The rates for the currencies these listings ask for (small enough to keep with a check). */
export function ratesFor(listings: readonly TradeListing[], rates: ChaosRates): ChaosRates {
  const out: Record<string, number> = {};
  for (const l of listings) {
    const c = l.price?.currency;
    const r = c === undefined ? undefined : rates[c];
    if (c !== undefined && r !== undefined) out[c] = r;
  }
  return out;
}

/** A listing's price in chaos; null without a price or a rate for its currency. */
export function listingChaos(price: TradePrice | null, rates: ChaosRates | null): number | null {
  if (!price) return null;
  if (price.currency === 'chaos') return price.amount;
  const rate = rates?.[price.currency];
  return rate ? price.amount * rate : null;
}

export function summarizeListings(
  listings: readonly TradeListing[],
  rates: ChaosRates | null,
): TradePriceSummary {
  const values = listings
    .map((l) => listingChaos(l.price, rates))
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  if (values.length === 0) return { priced: 0, minChaos: null, medianChaos: null };
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 ? (values[mid] ?? 0) : ((values[mid - 1] ?? 0) + (values[mid] ?? 0)) / 2;
  return { priced: values.length, minChaos: values[0] ?? null, medianChaos: median };
}

/** A refine row: a mapped stat filter (or a pseudo total over several) plus the user's choice. */
export type TradeFilterRow = Omit<TradeStatFilter, 'source'> &
  TradeFilterInput & { statId: string; source: TradeStatFilter['source'] | 'pseudo' };

/** Default min = this share of the rolled value, so near-identical items are found too. */
export const DEFAULT_MIN_FACTOR = 0.8;
/** Sources enabled by default; implicits and enchants are shown but start unticked. */
const DEFAULT_ENABLED: ReadonlySet<string> = new Set([
  'explicit',
  'crafted',
  'fractured',
  'desecrated',
]);

/** Integer rolls stay integers; decimal rolls (leech 0.6 %) keep one decimal. */
const scaledMin = (rolled: number) => {
  const v = rolled * DEFAULT_MIN_FACTOR;
  return Number.isInteger(rolled) ? Math.floor(v) : Math.floor(v * 10) / 10;
};

/**
 * Rows for the mapped filters only, with pseudo totals (life, resistances, ...) in front that
 * replace the rows they sum. Negative values (reduced, `-N`) start unticked without a min.
 * Every row's id is one `stats` (the game's live stat list) has, so the search and its trade link
 * never name a stat the site would refuse.
 */
export function defaultTradeRows(
  filters: readonly TradeStatFilter[],
  stats: Pick<TradeStatIndex, 'ids'>,
): TradeFilterRow[] {
  const rows = filters.flatMap((f): TradeFilterRow[] => {
    if (f.statId === null || !stats.ids.has(f.statId)) return [];
    const positive = f.value !== null && f.value > 0;
    const min = positive && f.value !== null ? scaledMin(f.value) : null;
    return [{ ...f, statId: f.statId, enabled: positive && DEFAULT_ENABLED.has(f.source), min }];
  });
  return withPseudoRows(rows, scaledMin, stats);
}
