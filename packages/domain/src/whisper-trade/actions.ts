import {
  type ChatCommand,
  ChatCommandError,
  hideout,
  invite,
  kick,
  tradeWith,
  whisper,
} from '../chat';
import type { Trade, TradeDirection, TradeInput } from './lifecycle';
import type { TradeRequest } from './types';

// Card buttons → one chat command each, never more per click. Pure: the app sends the result.

export type TradeAction = 'invite' | 'trade' | 'kick' | 'reply' | 'hideout' | 'thanks' | 'leave';

/** Buttons per direction, in display order. `leave` only shows after `thanks` was sent. */
export const TRADE_ACTIONS: Record<TradeDirection, readonly TradeAction[]> = {
  incoming: ['invite', 'trade', 'kick', 'reply'],
  outgoing: ['hideout', 'trade', 'thanks', 'leave'],
};

export interface TradeCommandContext {
  /** Filled reply / thanks text (required for `reply` and `thanks`). */
  text?: string;
  /** Own character name (required for `leave` = `/kick <own name>`). */
  ownName?: string;
}

const itemText = (r: TradeRequest): string =>
  r.kind === 'item'
    ? r.item
    : r.want.amount === null
      ? r.want.item
      : `${r.want.amount} ${r.want.item}`;

function priceText(r: TradeRequest): string {
  const p = r.kind === 'item' ? r.price : r.offer;
  return p ? `${p.amount} ${p.currency}` : '';
}

/** Replace `{item}`, `{price}` and `{player}`; unknown placeholders stay as typed. */
export function fillTemplate(template: string, trade: Trade): string {
  const values: Record<string, string> = {
    item: itemText(trade.request),
    price: priceText(trade.request),
    player: trade.player,
  };
  return template.replace(/\{(item|price|player)\}/g, (_, key: string) => values[key] ?? '');
}

/** The single chat command for one click. Throws `ChatCommandError` for invalid input. */
export function buildTradeCommand(
  trade: Trade,
  action: TradeAction,
  ctx: TradeCommandContext = {},
): ChatCommand {
  const { player } = trade;
  switch (action) {
    case 'invite':
      return invite(player);
    case 'trade':
      return tradeWith(player);
    case 'kick':
      return kick(player);
    case 'hideout':
      return hideout(player);
    case 'reply':
    case 'thanks':
      return whisper(player, ctx.text ?? '');
    case 'leave':
      if (!ctx.ownName) throw new ChatCommandError('set your character name to leave the party');
      return kick(ctx.ownName);
  }
}

/** Lifecycle step recorded after a successful send, or null when the state doesn't change. */
export function inputAfterSend(trade: Trade, action: TradeAction, at: number): TradeInput | null {
  if (action === 'invite') return { type: 'invited', id: trade.id, at };
  if (action === 'trade') return { type: 'trade-requested', id: trade.id, at };
  if (action === 'kick') return { type: 'kicked', id: trade.id, at };
  return null;
}
