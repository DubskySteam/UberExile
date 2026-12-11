import type { ItemRarity, ModifierSource } from './types';

// English client keyword strings for the clipboard item format.
// One table so localisation can swap it later.

export const SECTION_SEPARATOR = '--------';

export const ITEM_KEYWORDS = {
  itemClass: 'Item Class:',
  rarity: 'Rarity:',
  itemLevel: 'Item Level:',
  quality: 'Quality:',
  level: 'Level:',
  stackSize: 'Stack Size:',
  mapTier: 'Map Tier:',
  sockets: 'Sockets:',
  requirementsBlock: 'Requirements:',
  /** Compact form, e.g. `Requires Level 62, 180 Str` (unverified; also seen with a colon). */
  requiresLine: 'Requires',
  note: 'Note:',
  corrupted: 'Corrupted',
  mirrored: 'Mirrored',
  unidentified: 'Unidentified',
} as const;

/** Trailing tags on modifier lines. Lines without a tag are explicit. */
export const MOD_SOURCE_TAGS: [tag: string, source: ModifierSource][] = [
  ['(implicit)', 'implicit'],
  ['(crafted)', 'crafted'],
  ['(enchant)', 'enchant'],
  ['(fractured)', 'fractured'],
  ['(scourge)', 'scourge'],
  ['(crucible)', 'crucible'],
  ['(rune)', 'rune'],
  // PoE2 (Likely, from other tools' real samples).
  ['(added rune)', 'rune'],
  ['(desecrated)', 'desecrated'],
];

/** Lines that form flag-only sections. Only Corrupted/Mirrored/Unidentified are mapped to `flags` so far. */
export const FLAG_LINES: ReadonlySet<string> = new Set([
  'Corrupted',
  'Mirrored',
  'Unidentified',
  'Split',
  'Synthesised Item',
  'Fractured Item',
  'Shaper Item',
  'Elder Item',
  'Crusader Item',
  'Redeemer Item',
  'Hunter Item',
  'Warlord Item',
  'Searing Exarch Item',
  'Eater of Worlds Item',
]);

/** Usage/description text that is not a modifier (currency, gems, maps, flasks). */
export const DESCRIPTION_PREFIXES: readonly string[] = [
  'Right click',
  'Shift click',
  'Place into an item socket',
  'Travel to this Map',
  'Can be used in a personal Map Device',
  // Flask properties without a colon (unverified wording).
  'Recovers ',
  'Consumes ',
  'Currently has ',
  'Lasts ',
];

/** Rarities whose free-text sections are descriptions, not modifiers. */
export const NO_MODIFIER_RARITIES: ReadonlySet<ItemRarity> = new Set([
  'Currency',
  'Gem',
  'Divination Card',
  'Quest',
]);

/** Attribute labels in requirement lines (`Str: 180` / `180 Str`). */
export const REQUIREMENT_ATTRIBUTES: Record<string, 'str' | 'dex' | 'int'> = {
  Str: 'str',
  Dex: 'dex',
  Int: 'int',
};

/** Rarity values as printed after `Rarity:`. */
export const RARITY_VALUES: Record<string, ItemRarity> = {
  Normal: 'Normal',
  Magic: 'Magic',
  Rare: 'Rare',
  Unique: 'Unique',
  Currency: 'Currency',
  Gem: 'Gem',
  'Divination Card': 'Divination Card',
  Quest: 'Quest',
};
