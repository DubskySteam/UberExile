import { describe, expect, it } from 'vitest';
import { filterHistory } from './history-filter';
import type { HistoryEntry } from './ledger';
import type { TradeRequest } from './types';

const item = (name: string): TradeRequest => ({
  kind: 'item',
  item: name,
  price: { amount: 10, currency: 'chaos' },
  league: 'Standard',
  stash: null,
  note: null,
});
const bulk = (name: string): TradeRequest => ({
  kind: 'bulk',
  want: { amount: 5, item: name, currency: null },
  offer: { amount: 10, currency: 'chaos' },
  league: 'Standard',
  note: null,
});
const entry = (
  id: string,
  direction: HistoryEntry['direction'],
  player: string,
  request: TradeRequest,
): HistoryEntry => ({ id, direction, player, request, finishedAt: 0 });

const entries = [
  entry('a', 'incoming', 'OrbTrader', item('Headhunter Leather Belt')),
  entry('b', 'outgoing', 'MapRunner', bulk('Awakened Sextant')),
  entry('c', 'incoming', 'QuietBuyer', item('Tabula Rasa Simple Robe')),
];
const ids = (xs: HistoryEntry[]) => xs.map((e) => e.id);

describe('filterHistory', () => {
  it('matches item (bulk included) and player, case-insensitive', () => {
    expect(ids(filterHistory(entries, { text: 'HEAD', side: 'all' }))).toEqual(['a']);
    expect(ids(filterHistory(entries, { text: 'sextant', side: 'all' }))).toEqual(['b']);
    expect(ids(filterHistory(entries, { text: ' quiet ', side: 'all' }))).toEqual(['c']);
    expect(ids(filterHistory(entries, { text: '', side: 'all' }))).toEqual(['a', 'b', 'c']);
  });

  it('sold = incoming, bought = outgoing, combined with the text', () => {
    expect(ids(filterHistory(entries, { text: '', side: 'sold' }))).toEqual(['a', 'c']);
    expect(ids(filterHistory(entries, { text: '', side: 'bought' }))).toEqual(['b']);
    expect(ids(filterHistory(entries, { text: 'trader', side: 'bought' }))).toEqual([]);
  });
});
