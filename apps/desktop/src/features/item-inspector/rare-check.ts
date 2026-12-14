// Rare / magic price check via the official trade site. Pure apart from injected deps.
// Per check or "Search" click: ONE search + ONE listings request, plus the cached stats and divine
// rate, all through the shared rate-limited httpFetch. No game input.
import type { GameId } from '@uberexile/domain';
import type { ItemRarity, ParsedItem } from '@uberexile/domain/item';
import {
  buildTradeQuery,
  type ChaosRates,
  defaultTradeOptions,
  defaultTradeRows,
  NINJA_SITES,
  ratesFor,
  summarizeListings,
  TradeError,
  type TradeFilterRow,
  type TradeListing,
  type TradeQuery,
  type TradeSearch,
  type TradeStatIndex,
  tradeCategoryFor,
  tradeFiltersFor,
  tradeQueryOptions,
  tradeQueryUrl,
} from '@uberexile/domain/market';
import { errorMessage } from '@/core/ipc';
import type { PopupContent, PopupTrade } from './state';

export interface RareDeps {
  /** Cached `/data/stats` index (hours). */
  stats(game: GameId): Promise<TradeStatIndex>;
  /** Chaos per unit of each trade currency, from the cached poe.ninja currency overview. */
  chaosRates(game: GameId, league: string): Promise<ChaosRates>;
  search(game: GameId, league: string, query: TradeQuery): Promise<TradeSearch>;
  listings(game: GameId, search: TradeSearch): Promise<TradeListing[]>;
}

/**
 * Rarities always searched on trade. PoE2 uniques too: poe.ninja has no PoE2 unique prices.
 */
const TRADE_RARITIES: Readonly<Record<GameId, readonly ItemRarity[]>> = {
  poe1: ['Rare'],
  poe2: ['Rare', 'Unique'],
};

/**
 * Identified rares (and PoE2 uniques) are searched on trade; magic items too when their class has
 * a trade category (equipment, searched by category + mods; magic maps etc. stay on poe.ninja).
 */
export const isTradeSearch = (item: ParsedItem): boolean =>
  !item.flags.unidentified &&
  item.rarity !== null &&
  (TRADE_RARITIES[item.game].includes(item.rarity) ||
    (item.rarity === 'Magic' && tradeCategoryFor(item.game, item.itemClass) !== null));

/**
 * Uniques are found by name and base; their mod rows start unticked so the first search shows
 * every copy, and the page can narrow by rolls.
 */
const startRows = (item: ParsedItem, rows: TradeFilterRow[]): TradeFilterRow[] =>
  item.rarity === 'Unique' ? rows.map((r) => ({ ...r, enabled: false })) : rows;

const ERROR_TEXT: Partial<Record<TradeError['kind'], string>> = {
  'rate-limited': 'The trade site asked us to slow down. Try again in a minute.',
  network: 'Could not reach the trade site.',
};

function errorText(e: unknown): string {
  if (e instanceof TradeError && e.kind === 'http') {
    const status = e.status ? ` (HTTP ${e.status})` : '';
    return e.detail
      ? `The trade site refused the search: ${e.detail}${status}`
      : `The trade site answered with an error${status}. Try again later.`;
  }
  if (e instanceof TradeError) return ERROR_TEXT[e.kind] ?? e.message;
  return errorMessage(e);
}

/**
 * Searches trade for a rare / magic item. Without `refine` the rows come from the item's mods
 * (stats mapping) and the scope from its class. The result keeps rows and
 * options so the page can refine and search again.
 */
export async function priceRare(
  item: ParsedItem,
  league: string,
  head: Omit<PopupContent, 'status'>,
  deps: RareDeps,
  refine?: Pick<PopupTrade, 'rows' | 'unmapped' | 'options'>,
): Promise<PopupContent> {
  const game = item.game;
  let trade: PopupTrade | undefined;
  try {
    let rows: TradeFilterRow[];
    let unmapped: string[];
    const options = refine?.options ?? defaultTradeOptions(item);
    if (refine) ({ rows, unmapped } = refine);
    else {
      const stats = await deps.stats(game);
      const filters = tradeFiltersFor(item, stats);
      rows = startRows(item, defaultTradeRows(filters, stats));
      unmapped = filters.filter((f) => f.statId === null).map((f) => f.text);
    }
    const query = buildTradeQuery(item, rows, tradeQueryOptions(item, options));
    const empty: PopupTrade = {
      rows,
      unmapped,
      options,
      total: 0,
      listings: [],
      summary: { priced: 0, minChaos: null, medianChaos: null },
      divineChaos: null,
      tradeUrl: tradeQueryUrl(game, league, query),
    };
    trade = empty;
    const [search, rates] = await Promise.all([
      deps.search(game, league, query),
      // Without rates only listings in other currencies lose their chaos value; the search
      // still counts. Games without a rate source (PoE2, priced in exalted) get no summary:
      // the cheapest listing is shown as listed.
      NINJA_SITES[game]
        ? deps.chaosRates(game, league).catch((e: unknown): ChaosRates => {
            console.warn('rare check: no currency rates', e);
            return { chaos: 1 };
          })
        : null,
    ]);
    const divineChaos = rates?.divine ?? null;
    trade = { ...empty, total: search.total, divineChaos };
    const listings = await deps.listings(game, search);
    trade = rates
      ? {
          ...trade,
          listings,
          divineChaos,
          rates: ratesFor(listings, rates),
          summary: summarizeListings(listings, rates),
        }
      : { ...trade, listings, rates: {} };
  } catch (e) {
    return { ...head, status: 'error', message: errorText(e), trade };
  }
  if (trade.total === 0)
    return {
      ...head,
      status: 'unpriced',
      message: 'No listings match these filters. Untick or lower some on the page.',
      trade,
    };
  return { ...head, status: 'priced', trade };
}
