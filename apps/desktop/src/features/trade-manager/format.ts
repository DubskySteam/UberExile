// Pure display helpers shared by the page and the overlay panel.
import type { Price, Trade, TradeRequest, TradeState } from '@uberexile/domain/whisper-trade';

export const formatPrice = (p: Price): string => `${p.amount} ${p.currency}`;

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
