import { describe, expect, it } from 'vitest';
import { parseLogEvent } from '../log';
import { readFixture } from '../test-utils/fixtures';
import {
  EMPTY_TRADE_BOOK,
  logEventToTradeInput,
  MAX_TRADES,
  PURCHASE_MAX_AGE_MS,
  parseTradeWhisper,
  reduceTrades,
  THANKS_WINDOW_MS,
  type TradeBook,
  type TradeInput,
} from './index';

const ITEM =
  'Hi, I would like to buy your Tabula Rasa Simple Robe listed for 10 chaos in Standard (stash tab "~price"; position: left 1, top 2)';
const OTHER =
  'Hi, I would like to buy your Goldrim Leather Cap listed for 1 chaos in Standard (stash tab "~price"; position: left 3, top 2)';

let clock = 0;
const whisper = (
  player: string,
  text: string,
  direction: 'incoming' | 'outgoing' = 'incoming',
): TradeInput => ({
  type: 'whisper',
  direction,
  player,
  text,
  request: parseTradeWhisper(text, 'poe1'),
  at: ++clock,
});
const run = (inputs: TradeInput[], book: TradeBook = EMPTY_TRADE_BOOK) =>
  inputs.reduce(reduceTrades, book);
const states = (book: TradeBook) => book.trades.map((t) => t.state);
const one = (book: TradeBook) => {
  const [t] = book.trades;
  if (!t) throw new Error('no trade');
  return t;
};

describe('reduceTrades', () => {
  it('trade whisper creates a new card; a non-trade whisper alone does nothing', () => {
    expect(run([whisper('Bob', 'hello')]).trades).toHaveLength(0);
    const t = one(run([whisper('Bob', ITEM)]));
    expect(t).toMatchObject({
      state: 'new',
      direction: 'incoming',
      player: 'Bob',
      lastWhisper: ITEM,
    });
    expect(t.request).toMatchObject({ kind: 'item', item: 'Tabula Rasa Simple Robe' });
  });

  it('walks the happy path new, invited, in-area, trading, done', () => {
    let book = run([whisper('Bob', ITEM)]);
    const { id } = one(book);
    const steps: [TradeInput, string][] = [
      [{ type: 'invited', id, at: ++clock }, 'invited'],
      [{ type: 'player-joined', player: 'Bob', at: ++clock }, 'in-area'],
      [{ type: 'trade-requested', id, at: ++clock }, 'trading'],
      [{ type: 'trade-accepted', at: ++clock }, 'done'],
    ];
    for (const [input, expected] of steps) {
      book = reduceTrades(book, input);
      expect(one(book).state).toBe(expected);
    }
    expect(one(book).updatedAt).toBe(clock);
  });

  it('joined goes straight from new to in-area; other players do nothing', () => {
    const book = run([
      whisper('Bob', ITEM),
      { type: 'player-joined', player: 'Alice', at: ++clock },
    ]);
    expect(states(book)).toEqual(['new']);
    expect(states(run([{ type: 'player-joined', player: 'Bob', at: ++clock }], book))).toEqual([
      'in-area',
    ]);
  });

  it('trade cancelled returns to in-area; player left returns to invited', () => {
    const base = run([whisper('Bob', ITEM), { type: 'player-joined', player: 'Bob', at: ++clock }]);
    const { id } = one(base);
    const trading = run([{ type: 'trade-requested', id, at: ++clock }], base);
    expect(states(run([{ type: 'trade-cancelled', at: ++clock }], trading))).toEqual(['in-area']);
    expect(states(run([{ type: 'player-left', player: 'Bob', at: ++clock }], trading))).toEqual([
      'invited',
    ]);
  });

  it('trade accepted prefers the trade in "trading" over one only "in-area"', () => {
    let book = run([
      whisper('Bob', ITEM),
      whisper('Carl', OTHER),
      { type: 'player-joined', player: 'Bob', at: ++clock },
      { type: 'player-joined', player: 'Carl', at: ++clock },
    ]);
    const bob = book.trades.find((t) => t.player === 'Bob');
    book = run(
      [
        { type: 'trade-requested', id: bob?.id ?? '', at: ++clock },
        { type: 'trade-accepted', at: ++clock },
      ],
      book,
    );
    expect(book.trades.map((t) => [t.player, t.state])).toEqual([
      ['Carl', 'in-area'],
      ['Bob', 'done'],
    ]);
  });

  it('accepted / cancelled without a matching trade is a no-op (same object)', () => {
    const book = run([whisper('Bob', ITEM)]);
    expect(reduceTrades(book, { type: 'trade-accepted', at: ++clock })).toBe(book);
    expect(reduceTrades(book, { type: 'trade-cancelled', at: ++clock })).toBe(book);
  });

  it('trade accepted closes the only waiting purchase', () => {
    const book = run([
      whisper('Seller', ITEM, 'outgoing'),
      whisper('Buyer', OTHER),
      { type: 'trade-accepted', at: ++clock },
    ]);
    expect(book.trades.map((t) => [t.player, t.state])).toEqual([
      ['Buyer', 'new'],
      ['Seller', 'done'],
    ]);
    expect(book.acceptedAt).toBeUndefined();
  });

  it('an old waiting purchase is not closed by a later trade', () => {
    const book = run([whisper('Seller', ITEM, 'outgoing')]);
    clock += PURCHASE_MAX_AGE_MS + 1;
    expect(reduceTrades(book, { type: 'trade-accepted', at: ++clock })).toBe(book);
  });

  it('with several waiting purchases, the thanks whisper names the seller', () => {
    const accepted = run([
      whisper('SellerA', ITEM, 'outgoing'),
      whisper('SellerB', OTHER, 'outgoing'),
      { type: 'trade-accepted', at: ++clock },
    ]);
    expect(states(accepted)).toEqual(['new', 'new']);
    const book = run([whisper('SellerA', 'Thanks, good luck!', 'outgoing')], accepted);
    expect(book.trades.map((t) => [t.player, t.state])).toEqual([
      ['SellerB', 'new'],
      ['SellerA', 'done'],
    ]);
    expect(book.trades[1]?.lastWhisper).toBe('Thanks, good luck!');
    expect(book.acceptedAt).toBeUndefined();
  });

  it('a whisper to a seller long after the trade, or without one, closes nothing', () => {
    const base = run([whisper('SellerA', ITEM, 'outgoing'), whisper('SellerB', OTHER, 'outgoing')]);
    expect(states(run([whisper('SellerA', 'ty', 'outgoing')], base))).toEqual(['new', 'new']);
    const accepted = run([{ type: 'trade-accepted', at: ++clock }], base);
    clock += THANKS_WINDOW_MS + 1;
    expect(states(run([whisper('SellerA', 'ty', 'outgoing')], accepted))).toEqual(['new', 'new']);
  });

  it('merges duplicate whispers from the same buyer and keeps the state', () => {
    let book = run([whisper('Bob', ITEM)]);
    const { id } = one(book);
    book = run(
      [{ type: 'invited', id, at: ++clock }, whisper('Bob', `${ITEM} still there?`)],
      book,
    );
    expect(book.trades).toHaveLength(1);
    expect(one(book)).toMatchObject({ state: 'invited', lastWhisper: `${ITEM} still there?` });
  });

  it('a different item from the same buyer is a new card; follow-up text updates lastWhisper', () => {
    const book = run([whisper('Bob', ITEM), whisper('Bob', OTHER), whisper('Bob', 'ty')]);
    expect(book.trades).toHaveLength(2);
    expect(one(book).lastWhisper).toBe('ty');
  });

  it('a duplicate after the trade is closed starts a new card', () => {
    let book = run([whisper('Bob', ITEM)]);
    book = run([{ type: 'kicked', id: one(book).id, at: ++clock }, whisper('Bob', ITEM)], book);
    expect(states(book)).toEqual(['new', 'declined']);
  });

  it('tracks outgoing trades separately from incoming ones', () => {
    const book = run([whisper('Seller', ITEM, 'outgoing'), whisper('Seller', ITEM)]);
    expect(book.trades.map((t) => t.direction)).toEqual(['incoming', 'outgoing']);
  });

  it('dismiss closes any trade, also done ones; unknown ids are ignored', () => {
    let book = run([whisper('Bob', ITEM)]);
    const { id } = one(book);
    expect(reduceTrades(book, { type: 'dismissed', id: 'nope', at: ++clock })).toBe(book);
    book = run(
      [
        { type: 'player-joined', player: 'Bob', at: ++clock },
        { type: 'trade-accepted', at: ++clock },
      ],
      book,
    );
    expect(states(run([{ type: 'dismissed', id, at: ++clock }], book))).toEqual(['dismissed']);
  });

  it('ids are unique even for whispers in the same millisecond', () => {
    const at = ++clock;
    const book = run([
      { ...whisper('Bob', ITEM), at },
      { ...whisper('Bob', OTHER), at },
    ]);
    expect(new Set(book.trades.map((t) => t.id)).size).toBe(2);
  });

  it(`keeps at most ${MAX_TRADES} trades`, () => {
    const inputs = Array.from({ length: MAX_TRADES + 5 }, (_, i) => whisper(`P${i}`, ITEM));
    const book = run(inputs);
    expect(book.trades).toHaveLength(MAX_TRADES);
    expect(one(book).player).toBe(`P${MAX_TRADES + 4}`);
  });
});

describe('PoE2 purchase from the log', () => {
  // The order of a real purchase: no invite, join or trade window line reaches the log.
  const LOG = [
    '@To Seller_X: Hi, I would like to buy your Storm Bane, Mail Breaker listed for 2 exalted in Conquerors of Wraeclast (stash tab "10"; position: left 12, top 7)',
    '[SCENE] Set Source [Canal Hideout]',
    ': Trade accepted.',
    '@To Seller_X: Thanks, good luck!',
  ];
  const replay = (messages: string[]) => {
    let book = EMPTY_TRADE_BOOK;
    for (const m of messages) {
      const event = parseLogEvent(
        `2026/12/15 17:32:01 1 3ef23181 [INFO Client 1] ${m}`,
        'poe2',
      )?.event;
      const input = event ? logEventToTradeInput(event, ++clock, 'poe2') : null;
      if (input) book = reduceTrades(book, input);
    }
    return book;
  };

  it('closes the purchase on "Trade accepted."', () => {
    expect(states(replay(LOG.slice(0, 3)))).toEqual(['done']);
  });

  it('with another purchase waiting, closes it on the thanks whisper', () => {
    const other =
      '@To Seller_Y: Hi, I would like to buy your Body Rune listed for 1 exalted in Conquerors of Wraeclast (stash tab "~b/o 1 exalted"; position: left 1, top 6)';
    const book = replay([other, ...LOG]);
    expect(book.trades.map((t) => [t.player, t.state])).toEqual([
      ['Seller_X', 'done'],
      ['Seller_Y', 'new'],
    ]);
  });
});

describe('sim-log trade scenario', () => {
  it('drives the first incoming card through to done', () => {
    const lines = readFixture('poe1', 'logs', 'scenarios/trade.txt')
      .split('\n')
      .filter((l) => l.trim() && !l.startsWith('#'))
      .map((m) => `2026/11/21 15:00:00 1 cff94598 [INFO Client 1] ${m.replace(/\r$/, '')}`);
    let book = EMPTY_TRADE_BOOK;
    for (const line of lines) {
      const event = parseLogEvent(line, 'poe1')?.event;
      const input = event ? logEventToTradeInput(event, ++clock, 'poe1') : null;
      if (input) book = reduceTrades(book, input);
    }
    expect(book.trades.map((t) => [t.player, t.state])).toEqual([
      ['GuildBuyer', 'new'],
      ['SomeBuyer', 'done'],
    ]);
    expect(book.trades[1]?.lastWhisper).toBe('sure, one moment');
  });
});
