import data from './data/poe1-map-mods.json';
import poe2Data from './data/poe2-map-mods.json';
import type { MapModSet } from './map-mods';

// Text on map items besides their mods. Search fragments must never match it.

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

const tabletModLines = new Set(poe2Data.sets.tablet.flatMap((m) => m.lines));

/**
 * The same for tablets: their names, the implicit and unique tablet lines ("Adds Abysses to a
 * Map", "# uses remaining") and likely header lines; the item class label is not checked yet.
 * A unique line worded like a tablet mod may match: that tablet has the effect too.
 */
const POE2_TABLET_TEXT: readonly string[] = [
  ...poe2Data.tabletNames,
  ...poe2Data.tabletImplicits.filter((l) => !tabletModLines.has(l)),
  'Precursor Tablet',
  'Item Class: Tablet',
  'Item Class: Tablets',
  'Item Class: Precursor Tablets',
  'Item Level: #',
  'Rarity: Normal',
  'Rarity: Magic',
  'Rarity: Rare',
  'Rarity: Unique',
  'Corrupted',
  'Unidentified',
  ',',
  "'",
];

/** Per set: text on the item besides its mods, which no fragment may match. */
export const MAP_ITEM_TEXT: Record<MapModSet, readonly string[]> = {
  map: POE1_ITEM_TEXT,
  uber: POE1_ITEM_TEXT,
  waystone: POE2_WAYSTONE_TEXT,
  tablet: POE2_TABLET_TEXT,
};
