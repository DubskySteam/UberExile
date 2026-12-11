import type { GameId } from '../../game';

export const TRADE_POE1_PAGE_BASE = 'https://www.pathofexile.com/trade';
export const TRADE_POE2_PAGE_BASE = 'https://www.pathofexile.com/trade2';

export interface TradeSiteSupport {
  /** Root of the trade pages we link to, or null when we don't build links for the game. */
  readonly pageBase: string | null;
  /** Realm segment before the league in page links (`/trade2/search/poe2/<league>`), if any. */
  readonly pageRealm: string | null;
  /** Item search, stat filters and item categories. They need the game's item format and stat data. */
  readonly itemSearch: boolean;
  /** Where the item level filter lives in a search body: PoE2 moved it into `type_filters`. */
  readonly ilvlFilterGroup: 'misc_filters' | 'type_filters';
  /**
   * Stat texts without the leading `+` (`# to maximum Life`): PoE2 writes them that way while
   * the item still shows `+87 to maximum Life`.
   */
  readonly statTextDropsPlus: boolean;
}

/**
 * What we use of the official trade site, per game. PoE2's search and stats endpoints were checked
 * on 2026-12-11; its page links follow the site's `/trade2/search/poe2/<league>` form.
 */
export const TRADE_SITE_SUPPORT: Readonly<Record<GameId, TradeSiteSupport>> = {
  poe1: {
    pageBase: TRADE_POE1_PAGE_BASE,
    pageRealm: null,
    itemSearch: true,
    ilvlFilterGroup: 'misc_filters',
    statTextDropsPlus: false,
  },
  poe2: {
    pageBase: TRADE_POE2_PAGE_BASE,
    pageRealm: 'poe2',
    itemSearch: true,
    ilvlFilterGroup: 'type_filters',
    statTextDropsPlus: true,
  },
};
