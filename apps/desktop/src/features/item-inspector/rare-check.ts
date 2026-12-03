// Rare / magic price check via the official trade site. Pure apart from injected deps.
// Per check or "Search" click: ONE search + ONE listings request, plus the cached stats and divine
// rate, all through the shared rate-limited httpFetch. No game input.
import type { GameId } from '@uberexile/domain';
import type { ParsedItem } from '@uberexile/domain/item';
import {
  buildTradeQuery,
  type ChaosRates,
  defaultTradeOptions,
  defaultTradeRows,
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
 * Identified PoE1 rares are searched on trade; magic items too when their class has a trade
 * category (equipment, searched by category + mods; magic maps etc. stay on poe.ninja).
 */
export const isTradeSearch = (item: ParsedItem): boolean =>
  item.game === 'poe1' &&
  !item.flags.unidentified &&
  (item.rarity === 'Rare' ||
    (item.rarity === 'Magic' && tradeCategoryFor(item.game, item.itemClass) !== null));

const ERROR_TEXT: Partial<Record<TradeError['kind'], string>> = {
  'rate-limited': 'The trade site asked us to slow down. Try again in a minute.',
  network: 'Could not reach the trade site.',
};

function errorText(e: unknown): string {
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
      const filters = tradeFiltersFor(item, await deps.stats(game));
      rows = defaultTradeRows(filters);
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
      // still counts.
      deps.chaosRates(game, league).catch((e: unknown): ChaosRates => {
        console.warn('rare check: no currency rates', e);
        return { chaos: 1 };
      }),
    ]);
    const divineChaos = rates.divine ?? null;
    trade = { ...empty, total: search.total, divineChaos };
    const listings = await deps.listings(game, search);
    trade = {
      ...trade,
      listings,
      divineChaos,
      rates: ratesFor(listings, rates),
      summary: summarizeListings(listings, rates),
    };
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
