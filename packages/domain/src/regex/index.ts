// In-game search box regex helpers.

export {
  buildCustomSearch,
  type CustomSearch,
  type CustomTerm,
  checkPattern,
  type PatternIssue,
  type TermOp,
} from './custom';
export {
  buildMapSearch,
  containingMods,
  type MapMod,
  type MapModSet,
  type MapSearch,
  type MapSearchOptions,
  mapModFragments,
  mapModOverlaps,
  POE1_MAP_MODS,
  shortestUniqueFragment,
} from './map-mods';
export { type AtLeastOptions, atLeast } from './numbers';
export {
  anyOf,
  type BuiltSearch,
  buildSearch,
  escapeTerm,
  SEARCH_MAX_LENGTH,
  type SearchTerm,
} from './search';
export {
  buildVendorSearch,
  gemLevels,
  linkedColours,
  linkedSockets,
  movementSpeed,
} from './vendor';
