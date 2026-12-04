// Check flow: copy hovered item → parse (inspect) → optional poe.ninja quote.
// Pure apart from injected deps.
import type { GameId } from '@uberexile/domain';
import { type ParsedItem, parseItem } from '@uberexile/domain/item';
import {
  matchItem,
  NINJA_EXCHANGE_TYPES,
  type NinjaOverview,
  type NinjaType,
  ninjaPageUrl,
  ninjaTypesFor,
  sparklinePoints,
  tradeSearchUrl,
  type UnpricedReason,
} from '@uberexile/domain/market';
import { errorMessage } from '@/core/ipc';
import { isTradeSearch, priceRare, type RareDeps } from './rare-check';
import type { PopupContent } from './state';

export interface PriceCheckDeps {
  /** ONE copy of the hovered item. null when nothing is hovered. */
  copy(advanced: boolean): Promise<string | null>;
  game(): GameId;
  league(game: GameId): string;
  /** Cached overview (15 min, see queries.ts). */
  overview(game: GameId, league: string, type: NinjaType): Promise<NinjaOverview>;
  now(): Date;
  /** Rare items via the trade site; without it rares stay unpriced. */
  rare?: RareDeps;
}

export type InspectDeps = Pick<PriceCheckDeps, 'copy' | 'game' | 'league'>;

const REASON_TEXT: Record<UnpricedReason, (league: string) => string> = {
  'not-priceable': () => 'Not priceable yet. Magic, normal and unidentified rare items come later.',
  unidentified: () => 'Unidentified unique: identify it to see its price.',
  'not-found': (league) => `No poe.ninja price for this item in ${league}.`,
};

const errorText = errorMessage;

const EXCHANGE: ReadonlySet<NinjaType> = new Set(NINJA_EXCHANGE_TYPES);

/**
 * Not-found text. Currency-like items that poe.ninja skips in a league trade too rarely there
 * (Scroll of Wisdom in Hardcore), which is not an error.
 */
export function notFoundText(item: ParsedItem, types: readonly NinjaType[], league: string) {
  if (types.length > 0 && types.every((t) => EXCHANGE.has(t)))
    return `poe.ninja doesn't track ${item.baseType} in ${league}: it trades too rarely there. Check the trade site instead.`;
  return REASON_TEXT['not-found'](league);
}

export function itemTitle(item: ParsedItem): { title: string; subtitle: string | null } {
  if (item.name) return { title: item.name, subtitle: item.baseType };
  return { title: item.baseType, subtitle: item.gemLevel ? `Level ${item.gemLevel}` : null };
}

/** Copy + parse only: never makes a network request. `item` is set when the copy was an item. */
export async function inspectCopied(deps: InspectDeps, advanced: boolean): Promise<PopupContent> {
  const game = deps.game();
  const league = deps.league(game);
  const fail = (status: 'error' | 'unpriced', message: string): PopupContent => ({
    status,
    title: 'Item check',
    subtitle: null,
    league,
    message,
  });
  let text: string | null;
  try {
    text = await deps.copy(advanced);
  } catch (e) {
    return fail('error', errorText(e));
  }
  if (!text)
    return fail('unpriced', 'Nothing copied. Hover an item in game and press the hotkey again.');
  const item = parseItem(text, game);
  if (!item) return fail('unpriced', 'That is not an item.');
  return { ...itemTitle(item), league, status: 'inspected', item };
}

/** poe.ninja lookup (trade search for rares) for a parsed item, no game input. Keeps the item. */
export async function priceItem(
  item: ParsedItem,
  deps: Pick<PriceCheckDeps, 'game' | 'league' | 'overview' | 'now' | 'rare'>,
): Promise<PopupContent> {
  const game = item.game;
  const league = deps.league(game);
  const head = { ...itemTitle(item), league, item };
  if (deps.rare && isTradeSearch(item)) return priceRare(item, league, head, deps.rare);
  const types = ninjaTypesFor(item, game);
  if (types.length === 0)
    return { ...head, status: 'unpriced', message: REASON_TEXT['not-priceable'](league) };

  let reason: UnpricedReason = 'not-found';
  try {
    for (const type of types) {
      const result = matchItem(item, await deps.overview(game, league, type));
      if (result.ok) {
        const { quote, entry, confidence, quantity, gemLevelUsed } = result;
        return {
          ...head,
          status: 'priced',
          quote: {
            chaos: quote.chaos,
            divine: quote.divine,
            listings: quote.listings,
            confidence,
            quantity,
            ...(gemLevelUsed !== undefined ? { gemLevelUsed } : {}),
            points: sparklinePoints(entry, deps.now()),
            ninjaUrl: ninjaPageUrl(game, league, type, entry.detailsId) ?? undefined,
            history: entry.detailsId ? { type, detailsId: entry.detailsId } : undefined,
          },
        };
      }
      reason = result.reason;
      if (reason !== 'not-found') break;
    }
  } catch (e) {
    return { ...head, status: 'error', message: errorText(e) };
  }
  if (reason !== 'not-found')
    return { ...head, status: 'unpriced', message: REASON_TEXT[reason](league) };
  const tradeUrl = tradeSearchUrl(game, league, item);
  return {
    ...head,
    status: 'unpriced',
    message: notFoundText(item, types, league),
    ...(tradeUrl ? { tradeUrl } : {}),
  };
}

/** Inspect, then price when the copy was an item. */
export async function runPriceCheck(
  deps: PriceCheckDeps,
  advanced: boolean,
): Promise<PopupContent> {
  const inspected = await inspectCopied(deps, advanced);
  return inspected.item ? priceItem(inspected.item, deps) : inspected;
}
