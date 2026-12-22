// In-game search box regex helpers.

export {
  buildCustomSearch,
  type CustomSearch,
  type CustomTerm,
  checkPattern,
  type PatternIssue,
  type TermOp,
} from './custom';
export { MAP_ITEM_TEXT } from './map-item-text';
export {
  buildMapSearch,
  containingMods,
  MAP_MOD_SETS,
  MAP_MODS,
  MAP_QUANTITY_FILTER,
  type MapMod,
  type MapModSet,
  type MapSearch,
  type MapSearchOptions,
  mapModFragments,
  mapModOverlaps,
  POE1_MAP_MODS,
  type Poe1MapModSet,
  shortestUniqueFragment,
} from './map-mods';
export { type AtLeastOptions, atLeast } from './numbers';
export {
  anyOf,
  type BuiltSearch,
  buildSearch,
  escapeTerm,
  SEARCH_MAX_LENGTH,
  type SearchSegment,
  type SearchTerm,
  searchSegments,
} from './search';
export {
  buildVendorSearch,
  gemLevels,
  HAS_LINKED_SOCKETS,
  linkedColours,
  linkedSockets,
  movementSpeed,
} from './vendor';
