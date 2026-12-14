import { parseTradeWhisper, type Trade, type TradeRequest } from '@uberexile/domain/whisper-trade';
import { describe, expect, it } from 'vitest';
import {
  currencyTone,
  filterOpenTrades,
  formatPrice,
  formatStash,
  nextAction,
  openTradeCounts,
  requestPrice,
  requestTitle,
  visibleTrades,
} from './format';

const parse = (text: string): TradeRequest => {
  const r = parseTradeWhisper(text, 'poe1');
  if (!r) throw new Error(`not a trade whisper: ${text}`);
  return r;
};
const ITEM = parse(
  'Hi, I would like to buy your Tabula Rasa Simple Robe listed for 10 chaos in Standard (stash tab "~price"; position: left 1, top 2)',
);
const BULK = parse("Hi, I'd like to buy your 100 Chaos Orb for my 1 Divine Orb in Standard.");
const UNPRICED = parse('Hi, I would like to buy your Goldrim Leather Cap in Standard');

describe('trade-manager format', () => {
  it('title, price and stash for item / bulk / unpriced', () => {
    expect(requestTitle(ITEM)).toBe('Tabula Rasa Simple Robe');
    expect(requestTitle(BULK)).toBe('100 Chaos Orb');
    expect(formatPrice(requestPrice(ITEM) ?? { amount: 0, currency: '' })).toBe('10 chaos');
    expect(requestPrice(BULK)).toEqual({ amount: 1, currency: 'divine' });
    expect(requestPrice(UNPRICED)).toBeNull();
    expect(formatStash(ITEM)).toBe('tab "~price", left 1, top 2');
    expect(formatStash(BULK)).toBeNull();
    expect(formatStash(UNPRICED)).toBeNull();
  });

  it('currency tones use design tokens', () => {
    expect(currencyTone('chaos')).toBe('text-chaos');
    expect(currencyTone('divine')).toBe('text-divine');
    expect(currencyTone('alch')).toBe('text-text');
  });

  it('the main list hides dismissed trades only', () => {
    const trade = (state: Trade['state']): Trade => ({
      id: state,
      direction: 'incoming',
      player: 'Bob',
      request: ITEM,
      state,
      createdAt: 0,
      updatedAt: 0,
      lastWhisper: '',
    });
    const all = [trade('new'), trade('done'), trade('dismissed'), trade('declined')];
    expect(visibleTrades(all).map((t) => t.state)).toEqual(['new', 'done', 'declined']);
  });

  it('the open tab filters open trades by selling (incoming) and buying (outgoing)', () => {
    const t = (id: string, direction: Trade['direction'], state: Trade['state']): Trade => ({
      id,
      direction,
      player: 'Bob',
      request: ITEM,
      state,
      createdAt: 0,
      updatedAt: 0,
      lastWhisper: '',
    });
    const all = [
      t('a', 'incoming', 'new'),
      t('b', 'outgoing', 'invited'),
      t('c', 'incoming', 'done'),
      t('d', 'incoming', 'in-area'),
      t('e', 'outgoing', 'dismissed'),
    ];
    expect(filterOpenTrades(all, 'all').map((x) => x.id)).toEqual(['a', 'b', 'd']);
    expect(filterOpenTrades(all, 'selling').map((x) => x.id)).toEqual(['a', 'd']);
    expect(filterOpenTrades(all, 'buying').map((x) => x.id)).toEqual(['b']);
    expect(openTradeCounts(all)).toEqual({ all: 3, selling: 2, buying: 1 });
  });

  it('the next step: invite then trade when selling, hideout then trade when buying', () => {
    expect(nextAction({ direction: 'incoming', state: 'new' })).toBe('invite');
    expect(nextAction({ direction: 'incoming', state: 'in-area' })).toBe('trade');
    expect(nextAction({ direction: 'outgoing', state: 'invited' })).toBe('hideout');
    expect(nextAction({ direction: 'outgoing', state: 'trading' })).toBe('trade');
  });
});
