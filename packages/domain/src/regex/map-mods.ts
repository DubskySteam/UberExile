import { NotImplementedError } from '../errors';
import type { GameId } from '../game';
import data from './data/poe1-map-mods.json';
import poe2Data from './data/poe2-waystone-mods.json';
import { atLeast } from './numbers';
import { anyOf, type BuiltSearch, buildSearch, type SearchTerm } from './search';

// Map mod search strings. Data: data/poe1-map-mods.json and data/poe2-waystone-mods.json
// (gen: `pnpm gen:map-mods <export> [--game poe2]`).

export type Poe1MapModSet = 'map' | 'uber';
export type MapModSet = Poe1MapModSet | 'waystone';

export interface MapMod {
  id: string;
  kind: 'prefix' | 'suffix';
  /** Effect lines as shown on the map, numbers replaced by `#`. */
  lines: string[];
}

export const POE1_MAP_MODS: Record<Poe1MapModSet, readonly MapMod[]> = data.sets as Record<
  Poe1MapModSet,
  MapMod[]
>;

export const MAP_MODS: Record<MapModSet, readonly MapMod[]> = {
  ...POE1_MAP_MODS,
  waystone: poe2Data.sets.waystone as MapMod[],
};

/** The sets each game's items roll from; the first is the default. */
export const MAP_MOD_SETS: Record<GameId, readonly MapModSet[]> = {
  poe1: ['map', 'uber'],
  poe2: ['waystone'],
};

/** Whether `minQuantity` works: PoE2 waystone headers are not checked against a real copy yet. */
export const MAP_QUANTITY_FILTER: Record<GameId, boolean> = { poe1: true, poe2: false };

/**
 * Text that can also appear on a map item and must never be matched by a fragment:
 * reward lines and map names. Whether header properties can match hasn't been checked yet.
 */
const POE1_ITEM_TEXT: readonly string[] = [
  ...data.rewardLines,
  ...data.mapNames,
  'Map Tier: #',
  'Item Quantity: #%',
  'Item Rarity: #%',
  'Monster Pack Size: #%',
  'Quality: #%',
  'Item Level: #',
  'Item Class: Maps',
  'Rarity: Normal',
  'Rarity: Magic',
  'Rarity: Rare',
  'Rarity: Unique',
  'Corrupted',
  'Unidentified',
  'Travel to this Map by using it in a personal Map Device. Maps can only be used once.',
];

/**
 * The same for waystones: their reward lines and names, and header lines as community search
 * guides match them (`Waystone Drop Chance:`, `Item Rarity:`); the exact header set is not
 * checked against a real copy yet, so it errs on the side of more text.
 */
const POE2_WAYSTONE_TEXT: readonly string[] = [
  ...poe2Data.rewardLines,
  ...poe2Data.waystoneNames,
  'Waystone Tier: #',
  'Waystone Drop Chance: #%',
  'Item Rarity: #%',
  'Monster Pack Size: #%',
  'Monster Effectiveness: #%',
  'Magic Monsters: #%',
  'Rare Monsters: #%',
  'Revives Available: #',
  'Item Level: #',
  'Item Class: Waystones',
  'Rarity: Normal',
  'Rarity: Magic',
  'Rarity: Rare',
  'Rarity: Unique',
  'Corrupted',
  'Unidentified',
  // The description and rare name lines are not known yet: assume they may hold either.
  ',',
  "'",
];

/** Per set: text on the item besides its mods, which no fragment may match. */
export const MAP_ITEM_TEXT: Record<MapModSet, readonly string[]> = {
  map: POE1_ITEM_TEXT,
  uber: POE1_ITEM_TEXT,
  waystone: POE2_WAYSTONE_TEXT,
};

/**
 * Characters a fragment may use: letters, space, `'` and `,`. No regex specials and no digits
 * (they vary), no `-` (negative numbers on the item would match it).
 */
const SEGMENT_SPLIT = /[^a-z ',]+/;

const trimmed = (s: string) => !s.startsWith(' ') && !s.endsWith(' ');

/**
 * Other mods that contain every line of `mod` (e.g. "Monsters cannot be Stunned" + "#% more
 * Monster Life" contains "#% more Monster Life"). Any fragment of `mod` also matches them,
 * which is correct: they carry the same effect.
 */
export function containingMods(mod: MapMod, allMods: readonly MapMod[]): MapMod[] {
  return allMods.filter((m) => m.id !== mod.id && mod.lines.every((l) => m.lines.includes(l)));
}

/**
 * Shortest pattern that matches one of `mod`'s lines and no line of any other mod (except the
 * `containingMods`) nor any `extra` text (case-insensitive, per line): a plain substring (never
 * spanning lines or numbers, no leading/trailing space) or, if strictly shorter, `a.*b` across
 * a number within one line. Ties go to the plain substring, then the earliest line/position.
 * `null` = each line of `mod` also occurs in some other mod, so no fragment is possible.
 */
export function shortestUniqueFragment(
  mod: MapMod,
  allMods: readonly MapMod[],
  extra: readonly string[] = [],
): string | null {
  const containing = new Set(containingMods(mod, allMods).map((m) => m.id));
  const corpusLines = [
    ...allMods.filter((m) => m.id !== mod.id && !containing.has(m.id)).flatMap((m) => m.lines),
    ...extra,
  ].map((l) => l.toLowerCase());
  const corpus = corpusLines.join('\n');
  const lineSegments = mod.lines.map((l) =>
    l
      .toLowerCase()
      .split(SEGMENT_SPLIT)
      .filter((s) => s.trim()),
  );
  const plain = plainFragment(lineSegments.flat(), corpus);
  // `a.*b` costs 2 extra chars; only try it when it can beat the plain substring.
  const maxTotal = plain ? plain.length - 3 : Number.POSITIVE_INFINITY;
  return spanningFragment(lineSegments, corpusLines, maxTotal) ?? plain;
}

function plainFragment(segments: string[], corpus: string): string | null {
  const maxLen = Math.max(0, ...segments.map((s) => s.length));
  for (let len = 1; len <= maxLen; len++) {
    for (const seg of segments) {
      for (let i = 0; i + len <= seg.length; i++) {
        const sub = seg.slice(i, i + len);
        if (trimmed(sub) && !corpus.includes(sub)) return sub;
      }
    }
  }
  return null;
}

/** All trimmed substrings of `s`, shortest first. */
function substrings(s: string): string[] {
  const out = new Set<string>();
  for (let len = 1; len <= s.length; len++) {
    for (let i = 0; i + len <= s.length; i++) {
      const sub = s.slice(i, i + len);
      if (trimmed(sub)) out.add(sub);
    }
  }
  return [...out];
}

/** Fallback: `a.*b` with `a` from one segment and `b` from the next one on the same line. */
function spanningFragment(
  lineSegments: string[][],
  corpusLines: string[],
  maxTotal: number,
): string | null {
  const pairs = lineSegments.flatMap((segs) =>
    segs.slice(1).map((right, k) => [substrings(segs[k] ?? ''), substrings(right)] as const),
  );
  const maxLen = Math.min(maxTotal, Math.max(0, ...lineSegments.flat().map((s) => s.length)) * 2);
  for (let total = 2; total <= maxLen; total++) {
    for (const [heads, tails] of pairs) {
      for (const head of heads) {
        if (head.length >= total) break;
        for (const tail of tails) {
          if (head.length + tail.length > total) break;
          if (head.length + tail.length < total) continue;
          const pattern = `${head}.*${tail}`;
          const re = new RegExp(pattern);
          if (!corpusLines.some((l) => re.test(l))) return pattern;
        }
      }
    }
  }
  return null;
}

/** Fragment per mod id for one set (computed once per set). */
const fragmentCache = new Map<MapModSet, Map<string, string | null>>();

export function mapModFragments(set: MapModSet): ReadonlyMap<string, string | null> {
  let cached = fragmentCache.get(set);
  if (!cached) {
    const mods = MAP_MODS[set];
    cached = new Map(mods.map((m) => [m.id, shortestUniqueFragment(m, mods, MAP_ITEM_TEXT[set])]));
    fragmentCache.set(set, cached);
  }
  return cached;
}

/** Per mod id: ids of other mods its fragment also matches (see `containingMods`). */
export function mapModOverlaps(set: MapModSet): ReadonlyMap<string, readonly string[]> {
  const mods = MAP_MODS[set];
  return new Map(mods.map((m) => [m.id, containingMods(m, mods).map((c) => c.id)]));
}

/** Matches the map's quantity header. The line text `Item Quantity: +N%` hasn't been checked in game yet. */
const QUANTITY_PREFIX = 'tity: \\+';

export interface MapSearchOptions {
  set?: MapModSet;
  /** Mod ids the map must not have. */
  avoid?: readonly string[];
  /** Mod ids the map should have: `all` (default) = every one (AND), `any` = at least one (OR). */
  want?: readonly string[];
  wantMode?: 'any' | 'all';
  /** Minimum Item Quantity in percent (PoE1 maps only). */
  minQuantity?: number;
}

export interface MapSearch extends BuiltSearch {
  /** Selected ids that are unknown or have no own fragment, so they are not in the query. */
  unmatched: string[];
  /** Unselected mods that the query also hits, because they contain a selected mod's text. */
  alsoMatches: string[];
}

/** Builds a map search: `"!a|b" "c|d" "tity: \+(...)%"`. */
export function buildMapSearch(opts: MapSearchOptions, game: GameId): MapSearch {
  const sets = MAP_MOD_SETS[game];
  const set = opts.set ?? sets[0] ?? 'map';
  if (!sets.includes(set)) throw new Error(`map mod set ${set} is not a ${game} set`);
  const wantsQuantity = opts.minQuantity !== undefined && opts.minQuantity > 0;
  if (wantsQuantity && !MAP_QUANTITY_FILTER[game]) {
    throw new NotImplementedError('PoE2 waystone thresholds');
  }
  const fragments = mapModFragments(set);
  const overlaps = mapModOverlaps(set);
  const selected = new Set([...(opts.avoid ?? []), ...(opts.want ?? [])]);
  const alsoMatches = new Set<string>();
  const unmatched: string[] = [];
  const pick = (ids: readonly string[] = []) =>
    ids.flatMap((id) => {
      const f = fragments.get(id);
      if (typeof f === 'string') {
        for (const o of overlaps.get(id) ?? []) if (!selected.has(o)) alsoMatches.add(o);
        return [f];
      }
      unmatched.push(id);
      return [];
    });
  const terms: SearchTerm[] = [];
  const avoid = anyOf(pick(opts.avoid));
  if (avoid) terms.push({ pattern: avoid, negate: true });
  const want = pick(opts.want);
  if (opts.wantMode === 'any') {
    if (want.length > 0) terms.push({ pattern: anyOf(want) });
  } else terms.push(...want.map((pattern) => ({ pattern })));
  if (wantsQuantity) {
    terms.push({ pattern: `${QUANTITY_PREFIX}${atLeast(opts.minQuantity ?? 0)}%` });
  }
  return { ...buildSearch(terms, game), unmatched, alsoMatches: [...alsoMatches] };
}
