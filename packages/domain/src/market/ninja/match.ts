import type { GameId } from '../../game';
import { classifyItem, ITEM_KEYWORDS, type ItemCategory, type ParsedItem } from '../../item';
import type { PriceQuote } from '../types';
import {
  NINJA_EXCHANGE_TYPES,
  type NinjaEntry,
  type NinjaOverview,
  type NinjaType,
  toPriceQuote,
} from './ninja';

// ParsedItem → poe.ninja price. Pure.

export type UnpricedReason =
  /** Rare, magic and normal items, and unknown categories. Rares are priced through trade search. */
  | 'not-priceable'
  /** Unidentified unique: the name line is missing. */
  | 'unidentified'
  /** The category is priceable but no overview entry matched. */
  | 'not-found';

export type PriceMatch =
  | {
      ok: true;
      quote: PriceQuote;
      entry: NinjaEntry;
      /** Stack size for currency-like items (price is per unit). */
      quantity: number;
      /** `low`: few listings, ambiguous variants, or an unverified rule (maps). */
      confidence: 'high' | 'low';
      /** Gems: the listed level the price is for, when poe.ninja has no line at the gem's own level. */
      gemLevelUsed?: number;
    }
  | { ok: false; reason: UnpricedReason };

/** Fewer listings than this → low confidence. */
export const LOW_LISTINGS = 10;

const EXCHANGE_CURRENCY: NinjaType[] = NINJA_EXCHANGE_TYPES.filter(
  (t) => t !== 'DivinationCard' && t !== 'Fragment',
);

/** Overviews to look in, in order. Empty = not priceable via poe.ninja. */
const TYPES_BY_CATEGORY: Partial<Record<ItemCategory, NinjaType[]>> = {
  currency: EXCHANGE_CURRENCY,
  fragment: ['Fragment', 'Scarab'],
  'divination-card': ['DivinationCard'],
  'skill-gem': ['SkillGem'],
  'support-gem': ['SkillGem'],
  map: ['Map'],
  'unique-weapon': ['UniqueWeapon'],
  'unique-armour': ['UniqueArmour'],
  'unique-accessory': ['UniqueAccessory'],
  'unique-flask': ['UniqueFlask'],
  'unique-jewel': ['UniqueJewel'],
  'unique-map': ['UniqueMap'],
};

export function ninjaTypesFor(item: ParsedItem, game: GameId): NinjaType[] {
  return TYPES_BY_CATEGORY[classifyItem(item, game)] ?? [];
}

const same = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

function mapTierOf(item: ParsedItem): number | null {
  for (const line of item.sections.flat()) {
    if (line.startsWith(ITEM_KEYWORDS.mapTier)) {
      const n = Number.parseInt(line.slice(ITEM_KEYWORDS.mapTier.length), 10);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

const largestLink = (item: ParsedItem) =>
  Math.max(0, ...(item.sockets ?? []).map((group) => group.length));

const byListings = (a: NinjaEntry, b: NinjaEntry) => (b.listings ?? 0) - (a.listings ?? 0);

function pickUnique(item: ParsedItem, entries: NinjaEntry[]): [NinjaEntry | undefined, boolean] {
  const links = largestLink(item);
  const named = entries.filter((e) => same(e.name, item.name) && same(e.baseType, item.baseType));
  const linked = named.filter((e) => (links >= 5 ? e.links === links : e.links === null));
  const pool = linked.length > 0 ? linked : named.filter((e) => e.links === null);
  const plain = pool.filter((e) => e.variant === null);
  const candidates = (plain.length > 0 ? plain : pool).sort(byListings);
  return [candidates[0], candidates.length > 1];
}

/**
 * poe.ninja lists gems only at a few levels (1–4, 20, 21). A level in between is priced from
 * the highest listed level below it, flagged as ambiguous (low confidence).
 */
function pickGem(item: ParsedItem, entries: NinjaEntry[]): [NinjaEntry | undefined, boolean] {
  const level = item.gemLevel ?? 1;
  const quality = item.quality ?? 0;
  const corrupted = item.flags.corrupted;
  const named = entries.filter(
    (e) =>
      same(e.name, item.baseType) &&
      e.gemLevel !== null &&
      e.gemLevel <= level &&
      (e.variant ?? '').endsWith('c') === corrupted,
  );
  if (named.length === 0) return [undefined, false];
  const listed = Math.max(...named.map((e) => e.gemLevel ?? 0));
  const pool = named.filter((e) => e.gemLevel === listed);
  const lowerLevel = pool.length > 0 && listed !== level;
  // Quality buckets (e.g. 0 / 20 / 23): the highest bucket the gem reaches, else the lowest.
  const q = (e: NinjaEntry) => e.gemQuality ?? 0;
  const reached = pool.filter((e) => q(e) <= quality).sort((a, b) => q(b) - q(a));
  // Below every bucket: fall back to the lowest one, but flag it (low confidence).
  if (reached[0]) return [reached[0], lowerLevel];
  return [[...pool].sort((a, b) => q(a) - q(b))[0], pool.length > 0];
}

// TODO(real map sample): confirm how in-game map text maps onto poe.ninja map names.
/** Maps are matched by name (+ `(Tier N)`), preferring the newest `Gen-N` variant. */
function pickMap(item: ParsedItem, entries: NinjaEntry[]): [NinjaEntry | undefined, boolean] {
  const tier = mapTierOf(item);
  const names = [item.baseType, tier ? `${item.baseType} (Tier ${tier})` : null];
  const pool = entries.filter((e) => names.some((n) => same(e.name, n)));
  const gen = (e: NinjaEntry) => Number(/^Gen-(\d+)$/.exec(e.variant ?? '')?.[1] ?? -1);
  const sorted = [...pool].sort((a, b) => gen(b) - gen(a) || byListings(a, b));
  return [sorted[0], true];
}

/** Match one item against one overview. */
export function matchItem(item: ParsedItem, overview: NinjaOverview): PriceMatch {
  const category = classifyItem(item, overview.game);
  if (!TYPES_BY_CATEGORY[category]) return { ok: false, reason: 'not-priceable' };
  if (category.startsWith('unique-') && !item.name) return { ok: false, reason: 'unidentified' };

  const { entries } = overview;
  let [entry, ambiguous]: [NinjaEntry | undefined, boolean] = [undefined, false];
  if (category.startsWith('unique-')) [entry, ambiguous] = pickUnique(item, entries);
  else if (category === 'skill-gem' || category === 'support-gem')
    [entry, ambiguous] = pickGem(item, entries);
  else if (category === 'map') [entry, ambiguous] = pickMap(item, entries);
  else entry = entries.find((e) => same(e.name, item.baseType));

  if (!entry) return { ok: false, reason: 'not-found' };
  const fewListings = entry.listings !== null && entry.listings < LOW_LISTINGS;
  const { gemLevel } = entry;
  return {
    ok: true,
    quote: toPriceQuote(entry, overview),
    entry,
    quantity: item.stackSize ?? 1,
    confidence: ambiguous || fewListings ? 'low' : 'high',
    ...(gemLevel !== null && gemLevel !== (item.gemLevel ?? 1) ? { gemLevelUsed: gemLevel } : {}),
  };
}

/** Try overviews in order (as given by `ninjaTypesFor`); the first match wins. */
export function matchItemAcross(item: ParsedItem, overviews: readonly NinjaOverview[]): PriceMatch {
  let last: PriceMatch = { ok: false, reason: 'not-found' };
  for (const overview of overviews) {
    const result = matchItem(item, overview);
    if (result.ok || result.reason !== 'not-found') return result;
    last = result;
  }
  return ninjaTypesFor(item, overviews[0]?.game ?? item.game).length === 0
    ? { ok: false, reason: 'not-priceable' }
    : last;
}
