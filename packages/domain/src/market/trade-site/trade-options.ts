// Rare / magic trade search scope: item class → trade category, plus the optional base, item
// level and level requirement filters. The category ids were checked on 2026-11-28; which class
// maps to which id is our best reading of the trade site, not confirmed for every class.
import type { GameId } from '../../game';
import type { ParsedItem } from '../../item';
import { TRADE_SITE_SUPPORT } from './games';
import type { TradeQueryOptions } from './trade-search';

/**
 * Clipboard `Item Class:` → trade `type_filters.category` id. Family ids (`weapon.dagger`,
 * `weapon.staff`, ...) where the API has them, so a search never misses the item's own class.
 * `Thrusting One Hand Swords` → `weapon.rapier` is not confirmed yet.
 */
const CATEGORY_BY_CLASS: Readonly<Record<string, string>> = {
  'Body Armours': 'armour.chest',
  Boots: 'armour.boots',
  Gloves: 'armour.gloves',
  Helmets: 'armour.helmet',
  Shields: 'armour.shield',
  Quivers: 'armour.quiver',
  Rings: 'accessory.ring',
  Amulets: 'accessory.amulet',
  Belts: 'accessory.belt',
  Trinkets: 'accessory.trinket',
  Bows: 'weapon.bow',
  Claws: 'weapon.claw',
  Wands: 'weapon.wand',
  Sceptres: 'weapon.sceptre',
  Warstaves: 'weapon.warstaff',
  Staves: 'weapon.staff',
  'Fishing Rods': 'weapon.rod',
  Daggers: 'weapon.dagger',
  'Rune Daggers': 'weapon.runedagger',
  'One Hand Swords': 'weapon.onesword',
  'Thrusting One Hand Swords': 'weapon.rapier',
  'Two Hand Swords': 'weapon.twosword',
  'One Hand Axes': 'weapon.oneaxe',
  'Two Hand Axes': 'weapon.twoaxe',
  'One Hand Maces': 'weapon.onemace',
  'Two Hand Maces': 'weapon.twomace',
  Jewels: 'jewel.base',
  'Abyss Jewels': 'jewel.abyss',
  'Life Flasks': 'flask',
  'Mana Flasks': 'flask',
  'Hybrid Flasks': 'flask',
  'Utility Flasks': 'flask',
};

/** Trade category id for an item class; null when unknown (maps, gems, currency, PoE2, ...). */
export function tradeCategoryFor(game: GameId, itemClass: string | null): string | null {
  if (!TRADE_SITE_SUPPORT[game].itemSearch || !itemClass) return null;
  return CATEGORY_BY_CLASS[itemClass] ?? null;
}

/** What the refine panel edits besides the stat rows. */
export interface TradeSearchOptions {
  /** From the item class; null = unknown, then the base type is the only narrowing. */
  category: string | null;
  /** Only the item's own base (`type`). Never for magic items: their name line holds the affixes. */
  matchBase: boolean;
  ilvl: { enabled: boolean; min: number | null };
  reqLevel: { enabled: boolean; max: number | null };
}

/** The base line names the base type only for normal/rare items. */
export const baseTypeKnown = (item: ParsedItem): boolean => item.rarity !== 'Magic';

/**
 * Defaults: category + rarity + mods. Base, item level and level requirement start off (the mods
 * set the price) but are prefilled; without a known category the base stays on (else the search
 * would cover every item class).
 */
export function defaultTradeOptions(item: ParsedItem): TradeSearchOptions {
  const category = tradeCategoryFor(item.game, item.itemClass);
  return {
    category,
    matchBase: category === null && baseTypeKnown(item),
    ilvl: { enabled: false, min: item.itemLevel },
    reqLevel: { enabled: false, max: item.requirements.level ?? null },
  };
}

/** Panel options → `buildTradeQuery` options. Disabled or empty number fields add no filter. */
export function tradeQueryOptions(item: ParsedItem, o: TradeSearchOptions): TradeQueryOptions {
  return {
    category: o.category,
    matchBase: o.matchBase && baseTypeKnown(item),
    ilvlMin: o.ilvl.enabled ? o.ilvl.min : null,
    reqLevelMax: o.reqLevel.enabled ? o.reqLevel.max : null,
  };
}
