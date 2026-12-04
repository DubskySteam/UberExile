// Official trade site browser links. The `?q=` format was checked in a browser on 2026-11-26.
// Only builds strings: opening is the app's job, no request is made.
import type { GameId } from '../../game';
import type { ParsedItem } from '../../item';
import { currencyId } from '../../whisper-trade/currency';
import { TRADE_SITE_SUPPORT } from './games';
import { BUYABLE_STATUS } from './trade-search';

/** Item searches: instant buyout and in person. */
const BUYABLE = { option: BUYABLE_STATUS } as const;
/** The bulk exchange keeps `online`; whether it takes the buyout statuses is unchecked. */
const ONLINE = { option: 'online' } as const;

function withQuery(
  base: string,
  page: 'search' | 'exchange',
  league: string,
  query: unknown,
): string {
  const q = encodeURIComponent(JSON.stringify(query));
  return `${base}/${page}/${encodeURIComponent(league)}?q=${q}`;
}

/** Bulk exchange page: pay `have`, receive `want` (trade static ids such as `chaos`, `divine`). */
export function tradeExchangeUrl(
  game: GameId,
  league: string,
  want: string,
  have = 'chaos',
): string | null {
  const base = TRADE_SITE_SUPPORT[game].pageBase;
  if (!base || !league.trim()) return null;
  const haveId = want === have ? 'divine' : have;
  return withQuery(base, 'exchange', league, {
    exchange: { status: ONLINE, have: [haveId], want: [want] },
  });
}

/**
 * Trade search for an item, or null when there is no useful link (PoE2 for now, rare and magic
 * items (see tradeQueryUrl), SSF leagues (no trade), unknown rarity). Currency with a known id goes to
 * the exchange (paying chaos, or divine for chaos itself); uniques search name + base; other
 * non-equipment (cards, gems, fragments, maps) by type.
 */
export function tradeSearchUrl(game: GameId, league: string, item: ParsedItem): string | null {
  const base = TRADE_SITE_SUPPORT[game].pageBase;
  if (!base || !league.trim() || /ssf/i.test(league)) return null;
  if (item.rarity === null) return null;
  if (item.rarity === 'Currency') {
    const id = currencyId(item.baseType, game);
    if (id) return tradeExchangeUrl(game, league, id);
  }
  if (item.rarity === 'Unique') {
    if (!item.name) return null;
    return withQuery(base, 'search', league, {
      query: { status: BUYABLE, name: item.name, type: item.baseType },
    });
  }
  if (item.rarity === 'Rare' || item.rarity === 'Magic' || item.rarity === 'Normal') return null;
  if (!item.baseType) return null;
  return withQuery(base, 'search', league, { query: { status: BUYABLE, type: item.baseType } });
}

/**
 * Trade page pre-filled with a full search body (the refined rare search), via the `?q=`
 * format. Opens without a search request of our own. Null for PoE2 and SSF.
 */
export function tradeQueryUrl(game: GameId, league: string, query: unknown): string | null {
  const base = TRADE_SITE_SUPPORT[game].pageBase;
  if (!base || !league.trim() || /ssf/i.test(league)) return null;
  return withQuery(base, 'search', league, query);
}
