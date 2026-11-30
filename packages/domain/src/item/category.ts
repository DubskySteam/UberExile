import type { GameId } from '../game';
import type { ParsedItem } from './types';

// Item category used to pick a price source (the poe.ninja overview type).
// Mapped from item class and rarity. These are PoE1 item classes; PoE2 uses the same table for now.

export type UniqueSlot = 'weapon' | 'armour' | 'accessory' | 'flask' | 'jewel' | 'map' | 'other';

export type ItemCategory =
  | 'currency'
  | 'fragment'
  | 'divination-card'
  | 'skill-gem'
  | 'support-gem'
  | 'map'
  | `unique-${UniqueSlot}`
  | 'rare'
  | 'magic'
  | 'normal'
  | 'other';

type NonUniqueCategory = Exclude<ItemCategory, `unique-${string}`>;

/**
 * Item class → category for non-unique items. Wins over rarity.
 * 'currency'/'fragment' are broad: price lookup matches them by name across all ninja currency-like overviews
 * (essences, fossils, oils, scarabs, ...). 'Misc Map Items' → fragment is unverified.
 */
const CLASS_CATEGORY: Record<string, NonUniqueCategory> = {
  'Stackable Currency': 'currency',
  'Delve Stackable Socketable Currency': 'currency',
  'Map Fragments': 'fragment',
  'Misc Map Items': 'fragment',
  'Divination Cards': 'divination-card',
  'Skill Gems': 'skill-gem',
  'Support Gems': 'support-gem',
  Maps: 'map',
};

/** Item class → unique slot (poe.ninja Unique* overviews). Quivers under weapons is unverified. */
const UNIQUE_SLOT: Record<string, UniqueSlot> = {
  Claws: 'weapon',
  Daggers: 'weapon',
  'Rune Daggers': 'weapon',
  Wands: 'weapon',
  'One Hand Swords': 'weapon',
  'Thrusting One Hand Swords': 'weapon',
  'One Hand Axes': 'weapon',
  'One Hand Maces': 'weapon',
  Sceptres: 'weapon',
  Bows: 'weapon',
  Staves: 'weapon',
  Warstaves: 'weapon',
  'Two Hand Swords': 'weapon',
  'Two Hand Axes': 'weapon',
  'Two Hand Maces': 'weapon',
  'Fishing Rods': 'weapon',
  Quivers: 'weapon',
  'Body Armours': 'armour',
  Helmets: 'armour',
  Gloves: 'armour',
  Boots: 'armour',
  Shields: 'armour',
  Amulets: 'accessory',
  Rings: 'accessory',
  Belts: 'accessory',
  'Life Flasks': 'flask',
  'Mana Flasks': 'flask',
  'Hybrid Flasks': 'flask',
  'Utility Flasks': 'flask',
  Jewels: 'jewel',
  'Abyss Jewels': 'jewel',
  Maps: 'map',
};

/** Rarity fallback when the item class is missing or not in the table. */
const RARITY_CATEGORY: Partial<Record<NonNullable<ParsedItem['rarity']>, NonUniqueCategory>> = {
  Currency: 'currency',
  'Divination Card': 'divination-card',
  Rare: 'rare',
  Magic: 'magic',
  Normal: 'normal',
};

/** Classifies a parsed item for price lookups. */
export function classifyItem(item: ParsedItem, _game: GameId): ItemCategory {
  const cls = item.itemClass ?? '';
  if (item.rarity === 'Unique') return `unique-${UNIQUE_SLOT[cls] ?? 'other'}`;
  const byClass = CLASS_CATEGORY[cls];
  if (byClass) return byClass;
  if (item.rarity === 'Gem') return / Support$/.test(item.baseType) ? 'support-gem' : 'skill-gem';
  return (item.rarity && RARITY_CATEGORY[item.rarity]) || 'other';
}
