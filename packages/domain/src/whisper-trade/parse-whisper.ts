import type { GameId } from '../game';
import { currencyId } from './currency';
import type { Price, TradeRequest } from './types';

// Trade-site whisper templates.
// One table per game and language, so localised templates can be added later.

const amount = (name: string) => `(?<${name}>\\d+(?:\\.\\d+)?)`;

interface WhisperTemplates {
  /** Single item, with stash position. Groups: item, amount?, currency?, league, tab, left, top, note. */
  itemWithStash: RegExp;
  /**
   * Single item without stash position (rare; seen in MercuryTrade samples). Without the `(stash tab ...)`
   * anchor the league and a note can't be told apart, so the whole rest is the league and note is null.
   */
  itemNoStash?: RegExp;
  /** Bulk / currency exchange. Groups: wantAmount?, wantItem, offerAmount, offerItem, league (no dots), note. */
  bulk?: RegExp;
}

const POE1_EN: WhisperTemplates = {
  itemWithStash: new RegExp(
    `^Hi, I would like to buy your (?<item>.+?)(?: listed for ${amount('amount')} (?<currency>\\S+))? in (?<league>.+?) \\(stash tab "(?<tab>[^"]*)"; position: left (?<left>\\d+), top (?<top>\\d+)\\)(?<note>.*)$`,
  ),
  itemNoStash: new RegExp(
    `^Hi, I would like to buy your (?<item>.+?)(?: listed for ${amount('amount')} (?<currency>\\S+))? in (?<league>.+)$`,
  ),
  bulk: new RegExp(
    `^Hi, I'd like to buy your (?:${amount('wantAmount')} )?(?<wantItem>.+?) for my ${amount('offerAmount')} (?<offerItem>.+?) in (?<league>[^.]+)\\.(?<note>.*)$`,
  ),
};

/**
 * Japanese, seen in a PoE2 log: league before item, and the stash words translated. Only the priced
 * item whisper is known; the unpriced and bulk ones are not.
 */
const JA: WhisperTemplates = {
  itemWithStash: new RegExp(
    `^こんにちは、(?<league>.+?) リーグで ${amount('amount')} (?<currency>\\S+) で売っている、あなたの (?<item>.+?) を購入したいです \\(スタッシュタブ "(?<tab>[^"]*)"; 位置: 左から (?<left>\\d+), 上から (?<top>\\d+)\\)(?<note>.*)$`,
  ),
};

/** The trade site writes the whisper in the seller's language; PoE2 uses the PoE1 English text. */
const TEMPLATES: Record<GameId, readonly WhisperTemplates[]> = {
  poe1: [POE1_EN, JA],
  poe2: [POE1_EN, JA],
};

const noteOf = (rest: string | undefined): string | null => rest?.trim() || null;

function price(
  value: string | undefined,
  currency: string | undefined,
  game: GameId,
): Price | null {
  if (value === undefined || currency === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return { amount: n, currency: currencyId(currency, game) ?? currency.toLowerCase() };
}

function matchItem(t: WhisperTemplates, text: string, game: GameId): TradeRequest | null {
  const withStash = t.itemWithStash.exec(text);
  if (withStash) {
    const g = withStash.groups ?? {};
    return {
      kind: 'item',
      item: g.item ?? '',
      price: price(g.amount, g.currency, game),
      league: g.league ?? '',
      stash: { tab: g.tab ?? '', left: Number(g.left), top: Number(g.top) },
      note: noteOf(g.note),
    };
  }
  const noStash = t.itemNoStash?.exec(text);
  if (!noStash) return null;
  const g = noStash.groups ?? {};
  return {
    kind: 'item',
    item: g.item ?? '',
    price: price(g.amount, g.currency, game),
    league: (g.league ?? '').trim(),
    stash: null,
    note: null,
  };
}

function matchBulk(t: WhisperTemplates, text: string, game: GameId): TradeRequest | null {
  const m = t.bulk?.exec(text);
  if (!m) return null;
  const g = m.groups ?? {};
  const offer = price(g.offerAmount, g.offerItem, game);
  if (!offer) return null;
  const wantItem = g.wantItem ?? '';
  return {
    kind: 'bulk',
    want: {
      amount: g.wantAmount === undefined ? null : Number(g.wantAmount),
      item: wantItem,
      currency: currencyId(wantItem, game),
    },
    offer,
    league: g.league ?? '',
    note: noteOf(g.note),
  };
}

/** Parse the text of a trade whisper (after `@From <player>: `). Returns null for non-trade whispers. */
export function parseTradeWhisper(text: string, game: GameId): TradeRequest | null {
  const clean = text.replace(/^﻿/, '').replace(/\r/g, '').trim();
  for (const t of TEMPLATES[game]) {
    const result = matchItem(t, clean, game) ?? matchBulk(t, clean, game);
    if (result) return result;
  }
  return null;
}
