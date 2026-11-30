import { describe, expect, it } from 'vitest';
import { ChatCommandError } from '../chat';
import {
  buildTradeCommand,
  fillTemplate,
  inputAfterSend,
  parseTradeWhisper,
  type Trade,
  type TradeRequest,
} from './index';

const request = (text: string): TradeRequest => {
  const r = parseTradeWhisper(text, 'poe1');
  if (!r) throw new Error('not a trade whisper');
  return r;
};
const trade = (r: TradeRequest, player = 'Some_Buyer'): Trade => ({
  id: 't1',
  direction: 'incoming',
  player,
  request: r,
  state: 'new',
  createdAt: 0,
  updatedAt: 0,
  lastWhisper: '',
});
const ITEM = trade(
  request(
    'Hi, I would like to buy your Tabula Rasa Simple Robe listed for 10 chaos in Standard (stash tab "~price"; position: left 1, top 2)',
  ),
);
const BULK = trade(
  request("Hi, I'd like to buy your 100 Chaos Orb for my 1 Divine Orb in Standard."),
);
const UNPRICED = trade(request('Hi, I would like to buy your Goldrim Leather Cap in Standard'));

describe('buildTradeCommand', () => {
  it.each([
    ['invite', '/invite Some_Buyer'],
    ['trade', '/tradewith Some_Buyer'],
    ['kick', '/kick Some_Buyer'],
    ['hideout', '/hideout Some_Buyer'],
  ] as const)('%s → %s', (action, expected) => {
    expect(buildTradeCommand(ITEM, action)).toBe(expected);
  });

  it('reply and thanks whisper the player with the given text', () => {
    expect(buildTradeCommand(ITEM, 'reply', { text: 'sold, sorry' })).toBe(
      '@Some_Buyer sold, sorry',
    );
    expect(buildTradeCommand(ITEM, 'thanks', { text: 'ty!' })).toBe('@Some_Buyer ty!');
  });

  it('leave kicks the own character', () => {
    expect(buildTradeCommand(ITEM, 'leave', { ownName: 'My_Char' })).toBe('/kick My_Char');
    expect(() => buildTradeCommand(ITEM, 'leave')).toThrow(ChatCommandError);
  });

  it('rejects names and texts that are not one valid command', () => {
    expect(() => buildTradeCommand(trade(ITEM.request, 'Bad Name'), 'invite')).toThrow(
      ChatCommandError,
    );
    expect(() => buildTradeCommand(ITEM, 'reply', { text: 'a\n/kick x' })).toThrow(
      ChatCommandError,
    );
    expect(() => buildTradeCommand(ITEM, 'reply', { text: '  ' })).toThrow(ChatCommandError);
    expect(() => buildTradeCommand(ITEM, 'leave', { ownName: 'me /x' })).toThrow(ChatCommandError);
  });
});

describe('fillTemplate', () => {
  it('fills item, price and player', () => {
    expect(fillTemplate('{player}: {item} for {price}?', ITEM)).toBe(
      'Some_Buyer: Tabula Rasa Simple Robe for 10 chaos?',
    );
    expect(fillTemplate('{item} for {price}', BULK)).toBe('100 Chaos Orb for 1 divine');
    expect(fillTemplate('{item} [{price}]', UNPRICED)).toBe('Goldrim Leather Cap []');
  });

  it('leaves other braces alone', () => {
    expect(fillTemplate('{foo} {item}', ITEM)).toBe('{foo} Tabula Rasa Simple Robe');
  });
});

describe('inputAfterSend', () => {
  it('records invite / trade / kick; other actions change no state', () => {
    expect(inputAfterSend(ITEM, 'invite', 5)).toEqual({ type: 'invited', id: 't1', at: 5 });
    expect(inputAfterSend(ITEM, 'trade', 5)).toEqual({ type: 'trade-requested', id: 't1', at: 5 });
    expect(inputAfterSend(ITEM, 'kick', 5)).toEqual({ type: 'kicked', id: 't1', at: 5 });
    for (const a of ['reply', 'hideout', 'thanks', 'leave'] as const) {
      expect(inputAfterSend(ITEM, a, 5)).toBeNull();
    }
  });
});
