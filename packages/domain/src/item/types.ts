import type { GameId } from '../game';

// Shape of a parsed clipboard item (Ctrl+C / Ctrl+Alt+C in game).
// Keep changes to these types additive so dependants don't break.

export type ItemRarity =
  | 'Normal'
  | 'Magic'
  | 'Rare'
  | 'Unique'
  | 'Currency'
  | 'Gem'
  | 'Divination Card'
  | 'Quest';

export type SocketColor = 'R' | 'G' | 'B' | 'W' | 'A' | 'DV';

/** One linked group, e.g. "R-R-B" → ['R','R','B']. */
export type SocketGroup = SocketColor[];

export type ModifierSource =
  | 'implicit'
  | 'explicit'
  | 'crafted'
  | 'enchant'
  | 'fractured'
  | 'scourge'
  | 'crucible'
  | 'rune'
  /** PoE2 desecrated mods: explicit mods with their own trade stat group. */
  | 'desecrated';

export interface ItemModifier {
  source: ModifierSource;
  /** Text as shown, minus the trailing "(implicit)" etc. */
  text: string;
  /** Advanced description (Ctrl+Alt+C) only. */
  tier?: number;
  name?: string;
}

export interface ItemRequirements {
  level?: number;
  str?: number;
  dex?: number;
  int?: number;
}

export interface ParsedItem {
  game: GameId;
  itemClass: string | null;
  rarity: ItemRarity | null;
  /** Name line for rare/unique items; null otherwise. */
  name: string | null;
  baseType: string;
  itemLevel: number | null;
  quality: number | null;
  /** Gems only (`Level: 20 (Max)` in the property section); null otherwise. */
  gemLevel: number | null;
  /** Stackable items (`Stack Size: 3/10` gives 3); null otherwise. */
  stackSize: number | null;
  requirements: ItemRequirements;
  /** PoE1 only; null when the item has no sockets. */
  sockets: SocketGroup[] | null;
  modifiers: ItemModifier[];
  flags: {
    corrupted: boolean;
    mirrored: boolean;
    unidentified: boolean;
  };
  /** Price note (`Note: ~price 10 chaos` gives `~price 10 chaos`); null when absent. */
  note: string | null;
  /** Sections split on the `--------` separator, lines trimmed. Useful for later passes. */
  sections: string[][];
}
