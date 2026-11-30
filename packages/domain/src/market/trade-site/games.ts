import type { GameId } from '../../game';

export const TRADE_POE1_PAGE_BASE = 'https://www.pathofexile.com/trade';

export interface TradeSiteSupport {
  /** Root of the trade pages we link to, or null when we don't build links for the game. */
  readonly pageBase: string | null;
  /** Item search, stat filters and item categories. They need the game's item format and stat data. */
  readonly itemSearch: boolean;
}

/**
 * What we use of the official trade site, per game. The league list works for both games
 * (see TRADE_API_BASE); everything item-related is PoE1 only until PoE2 items are parsed.
 */
export const TRADE_SITE_SUPPORT: Readonly<Record<GameId, TradeSiteSupport>> = {
  poe1: { pageBase: TRADE_POE1_PAGE_BASE, itemSearch: true },
  poe2: { pageBase: null, itemSearch: false },
};
