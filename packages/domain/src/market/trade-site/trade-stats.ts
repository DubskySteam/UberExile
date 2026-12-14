import { z } from 'zod';
import type { GameId } from '../../game';
import type { ModifierSource, ParsedItem } from '../../item';
import type { FetchLike } from '../../net';
import { TRADE_SITE_SUPPORT } from './games';
import { TRADE_API_BASE } from './leagues';
import { TradeError, tradeJson } from './trade-api';

// Item mod line → official trade stat id. Pure apart from the injected fetch.
// Stat texts use `#` for each rolled number.

const StatsSchema = z.object({
  result: z.array(
    z.object({
      id: z.string(),
      entries: z.array(
        z.object({ id: z.string(), text: z.string(), option: z.unknown().optional() }),
      ),
    }),
  ),
});

export interface TradeStat {
  /** e.g. `explicit.stat_3299347043`. */
  id: string;
  text: string;
  /** Stat group = trade id prefix (`explicit`, `implicit`, `crafted`, ...). */
  group: string;
  /** One entry per number in the text: null = rolled value (`#`), number = literal (`per 100`). */
  slots: (number | null)[];
}

export interface TradeStatIndex {
  game: GameId;
  /** `group|text with every number as #` → stats (rarely more than one). */
  byKey: Map<string, TradeStat[]>;
  /** Every id the site knows, option and pseudo stats included: a search with any other fails. */
  ids: ReadonlySet<string>;
  size: number;
}

export interface TradeStatFilter {
  /** Mod line as shown on the item. */
  text: string;
  source: ModifierSource;
  /** null = no trade stat matched this line. */
  statId: string | null;
  statText: string | null;
  /** Rolled values at the stat's `#` slots; negative for `reduced`/`less` or a `-` sign. */
  values: number[];
  /** What the trade API compares: the average of `values` (as far as we can tell); null without values. */
  value: number | null;
}

const TOKEN = /#|\d+(?:\.\d+)?/g;
const NUMBER = /\d+(?:\.\d+)?/g;

/** Item mod source → stat groups to look in, in order. Crucible trees have no text stats. */
const GROUPS_BY_SOURCE: Record<ModifierSource, readonly string[]> = {
  explicit: ['explicit'],
  implicit: ['implicit'],
  crafted: ['crafted'],
  fractured: ['fractured', 'explicit'],
  enchant: ['enchant'],
  scourge: ['scourge'],
  crucible: [],
  // PoE2 rune and soul core mods (trade group "Augment"); PoE1 has no such group.
  rune: ['rune'],
  desecrated: ['desecrated', 'explicit'],
};

/** Property labels that make `(Local)` stats apply (English client). */
const WEAPON_PROPERTIES = ['Attacks per Second:'] as const;
const ARMOUR_PROPERTIES = ['Armour:', 'Evasion Rating:', 'Energy Shield:'] as const;
// TODO(localisation): labels and DEFENCE_STAT are EN client text, like item/keywords.ts.
/** Local stats that belong to armour; every other `(Local)` stat belongs to weapons. */
const DEFENCE_STAT = /Armour|Evasion|Energy Shield/;
const LOCAL_SUFFIX = ' (Local)';

/** Text variants tried after the exact one, with the factor applied to the values. */
const VARIANTS: [from: RegExp, to: string, factor: -1][] = [
  [/(^|\s)-(?=\d)/g, '$1+', -1],
  [/\breduced\b/, 'increased', -1],
  [/\bless\b/, 'more', -1],
];

/** Lookup key: every number as `#`; for games whose stat texts drop it, a `+` before a number too. */
const keyOf = (game: GameId, group: string, text: string) => {
  const key = text.replace(TOKEN, '#');
  return `${group}|${TRADE_SITE_SUPPORT[game].statTextDropsPlus ? key.replace(/\+#/g, '#') : key}`;
};

/** Builds the lookup from a `/data/stats` response. Throws `TradeError('schema')` on a bad shape. */
export function buildStatIndex(game: GameId, raw: unknown): TradeStatIndex {
  const parsed = StatsSchema.safeParse(raw);
  if (!parsed.success) throw new TradeError('schema', 'unexpected trade stats response');
  const byKey = new Map<string, TradeStat[]>();
  const ids = new Set<string>();
  let size = 0;
  for (const group of parsed.data.result) {
    for (const entry of group.entries) {
      ids.add(entry.id);
      // Option stats (Delve rooms, eldritch tiers) are picked from a list, not matched by text.
      if (entry.option !== undefined) continue;
      const text = entry.text.trim();
      const slots = [...text.matchAll(TOKEN)].map((m) => (m[0] === '#' ? null : Number(m[0])));
      const stat: TradeStat = { id: entry.id, text, group: group.id, slots };
      const key = keyOf(game, group.id, text);
      const list = byKey.get(key);
      if (list) list.push(stat);
      else byKey.set(key, [stat]);
      size++;
    }
  }
  return { game, byKey, ids, size };
}

/** GET `/data/stats` (≈2 MB, cache it for hours). Throws `TradeError`. */
export async function fetchTradeStats(fetch: FetchLike, game: GameId): Promise<TradeStatIndex> {
  if (!TRADE_SITE_SUPPORT[game].itemSearch)
    throw new TradeError('unsupported-game', `trade stats for ${game} are not supported yet`);
  return buildStatIndex(game, await tradeJson(fetch, `${TRADE_API_BASE[game]}/data/stats`));
}

type LocalKind = 'weapon' | 'armour' | null;

function localKind(item: ParsedItem): LocalKind {
  const lines = item.sections.flat();
  const has = (labels: readonly string[]) => lines.some((l) => labels.some((p) => l.startsWith(p)));
  if (has(WEAPON_PROPERTIES)) return 'weapon';
  if (has(ARMOUR_PROPERTIES)) return 'armour';
  return null;
}

interface Hit {
  stat: TradeStat;
  values: number[];
}

/** Exact text lookup in one group; literal numbers must match too. */
function lookup(index: TradeStatIndex, group: string, text: string): Hit | null {
  const numbers = [...text.matchAll(NUMBER)].map((m) => Number(m[0]));
  for (const stat of index.byKey.get(keyOf(index.game, group, text)) ?? []) {
    if (stat.slots.length !== numbers.length) continue;
    if (stat.slots.some((s, i) => s !== null && s !== numbers[i])) continue;
    return { stat, values: numbers.filter((_, i) => stat.slots[i] === null) };
  }
  return null;
}

/** Exact text in every group first, then the sign/reduced variants, so a variant never beats an exact hit. */
function findStat(
  index: TradeStatIndex,
  groups: readonly string[],
  text: string,
  local: LocalKind,
): Hit | null {
  const tries: [string, 1 | -1][] = [[text, 1]];
  for (const [from, to, factor] of VARIANTS) {
    const changed = text.replace(from, to);
    if (changed !== text) tries.push([changed, factor]);
  }
  for (const [candidate, factor] of tries) {
    for (const group of groups) {
      const localHit = local ? lookup(index, group, candidate + LOCAL_SUFFIX) : null;
      const hit =
        localHit && (local === 'armour') === DEFENCE_STAT.test(localHit.stat.text)
          ? localHit
          : lookup(index, group, candidate);
      if (hit) return { stat: hit.stat, values: hit.values.map((v) => v * factor) };
    }
  }
  return null;
}

const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;

/** One filter per item modifier, in item order. Never throws; unknown lines stay unmapped. */
export function tradeFiltersFor(item: ParsedItem, index: TradeStatIndex): TradeStatFilter[] {
  const local = localKind(item);
  return item.modifiers.map((mod) => {
    const groups = item.game === index.game ? GROUPS_BY_SOURCE[mod.source] : [];
    const hit = findStat(index, groups, mod.text.trim(), local);
    return {
      text: mod.text,
      source: mod.source,
      statId: hit?.stat.id ?? null,
      statText: hit?.stat.text ?? null,
      values: hit?.values ?? [],
      value: hit ? average(hit.values) : null,
    };
  });
}
