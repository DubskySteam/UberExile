// Price lookups: poe.ninja (ninja/) and the official trade site (trade-site/). The HTTP
// plumbing they share (FetchLike, rate limiting) lives in net/.

export { NINJA_POE1_BASE, NINJA_POE1_PAGE_BASE, NINJA_SITES, type NinjaSite } from './ninja/games';
export {
  LOW_LISTINGS,
  matchItem,
  matchItemAcross,
  ninjaTypesFor,
  type PriceMatch,
  type UnpricedReason,
} from './ninja/match';
export {
  fetchNinjaOverview,
  NINJA_EXCHANGE_TYPES,
  NINJA_STASH_TYPES,
  type NinjaEntry,
  NinjaError,
  type NinjaErrorKind,
  type NinjaExchangeType,
  type NinjaOverview,
  type NinjaStashType,
  type NinjaType,
  ninjaOverviewUrl,
  parseExchangeOverview,
  parseStashOverview,
  sparklinePoints,
  toPriceQuote,
} from './ninja/ninja';
export {
  fetchNinjaHistory,
  ninjaHistoryUrl,
  parseExchangeHistory,
  parseStashHistory,
} from './ninja/ninja-history';
export { ninjaLeagueSlug, ninjaPageUrl } from './ninja/ninja-links';
export {
  TRADE_POE1_PAGE_BASE,
  TRADE_POE2_PAGE_BASE,
  TRADE_SITE_SUPPORT,
  type TradeSiteSupport,
} from './trade-site/games';
export {
  fetchTradeLeagues,
  isHardcoreLeague,
  isLeagueCacheFresh,
  isPermanentLeague,
  isRuthlessLeague,
  LEAGUE_CACHE_TTL_MS,
  parseTradeLeagues,
  pickDefaultLeague,
  resolveLeague,
  STANDARD_LEAGUE,
  stripHardcorePrefix,
  TRADE_API_BASE,
  type TradeLeague,
} from './trade-site/leagues';
export { TradeError, type TradeErrorKind, tradeJson } from './trade-site/trade-api';
export {
  tradeExchangeUrl,
  tradeQueryUrl,
  tradeSearchUrl,
} from './trade-site/trade-links';
export {
  baseTypeKnown,
  defaultTradeOptions,
  type TradeSearchOptions,
  tradeCategoryFor,
  tradeQueryOptions,
} from './trade-site/trade-options';
export {
  buildTradeQuery,
  type ChaosRates,
  chaosRates,
  DEFAULT_MIN_FACTOR,
  defaultTradeRows,
  fetchTradeListings,
  listingChaos,
  ratesFor,
  searchTrade,
  summarizeListings,
  TRADE_FETCH_MAX,
  type TradeFilterInput,
  type TradeFilterRow,
  type TradeListing,
  type TradePrice,
  type TradePriceSummary,
  type TradeQuery,
  type TradeQueryOptions,
  type TradeSearch,
} from './trade-site/trade-search';
export {
  buildStatIndex,
  fetchTradeStats,
  type TradeStat,
  type TradeStatFilter,
  type TradeStatIndex,
  tradeFiltersFor,
} from './trade-site/trade-stats';
export type { PricePoint, PriceQuote, PriceSource } from './types';
