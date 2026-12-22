// Pure display helpers shared by the page and the overlay panel.
import {
  isOpenTrade,
  type Price,
  type Trade,
  type TradeAction,
  type TradeRequest,
  type TradeState,
} from '@uberexile/domain/whisper-trade';

export const formatPrice = (p: Price): string => `${p.amount} ${p.currency}`;

/** Currency names as traders shorten them on the page (`div`, `c`); others as the whisper wrote them. */
const SHORT_CURRENCY: Record<string, string> = { chaos: 'c', divine: 'div' };
export const shortCurrency = (currency: string): string => SHORT_CURRENCY[currency] ?? currency;

/** Token class for a currency id (only the two with a token today). */
export function currencyTone(currency: string): string {
  if (currency === 'chaos') return 'text-chaos';
  if (currency === 'divine') return 'text-divine';
  return 'text-text';
}

/** Main line of a card: the item, or `100 Chaos Orb` for bulk. */
export function requestTitle(r: TradeRequest): string {
  if (r.kind === 'item') return r.item;
  return r.want.amount === null ? r.want.item : `${r.want.amount} ${r.want.item}`;
}

/** What is paid: listed price, bulk offer, or null when unpriced. */
export const requestPrice = (r: TradeRequest): Price | null =>
  r.kind === 'item' ? r.price : r.offer;

export function formatStash(r: TradeRequest): string | null {
  if (r.kind !== 'item' || !r.stash) return null;
  const { tab, left, top } = r.stash;
  return `tab "${tab}", left ${left}, top ${top}`;
}

type Tone = 'neutral' | 'accent' | 'success' | 'danger';

export const STATE_BADGE: Record<TradeState, { label: string; tone: Tone }> = {
  new: { label: 'new', tone: 'accent' },
  invited: { label: 'invited', tone: 'neutral' },
  'in-area': { label: 'in area', tone: 'accent' },
  trading: { label: 'trading', tone: 'accent' },
  done: { label: 'done', tone: 'success' },
  declined: { label: 'declined', tone: 'danger' },
  dismissed: { label: 'dismissed', tone: 'neutral' },
};

/** Cards shown in the main list: everything not dismissed, newest first (store order). */
export const visibleTrades = (trades: readonly Trade[]): Trade[] =>
  trades.filter((t) => t.state !== 'dismissed');

/** Open tab filter: selling = someone whispered you (incoming), buying = you whispered them. */
export const TRADE_FILTERS = ['all', 'selling', 'buying'] as const;
export type TradeFilter = (typeof TRADE_FILTERS)[number];

const matchesFilter = (t: Trade, f: TradeFilter): boolean =>
  f === 'all' || (f === 'selling') === (t.direction === 'incoming');

/** Open trades for the filter, newest first (store order). */
export const filterOpenTrades = (trades: readonly Trade[], filter: TradeFilter): Trade[] =>
  trades.filter((t) => isOpenTrade(t) && matchesFilter(t, filter));

/** Open trades per filter, for the filter's labels. */
export function openTradeCounts(trades: readonly Trade[]): Record<TradeFilter, number> {
  const open = trades.filter(isOpenTrade);
  const selling = open.filter((t) => t.direction === 'incoming').length;
  return { all: open.length, selling, buying: open.length - selling };
}

/** The button that moves the trade on: invite then trade (selling), hideout then trade (buying). */
export function nextAction(t: Pick<Trade, 'direction' | 'state'>): TradeAction {
  if (t.direction === 'incoming') return t.state === 'new' ? 'invite' : 'trade';
  return t.state === 'new' || t.state === 'invited' ? 'hideout' : 'trade';
}
