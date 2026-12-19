import { describe, expect, it } from 'vitest';
import { dropTradeLeagues, tradeLeagues } from './league-data';
import type { HistoryEntry } from './ledger';

const entry = (id: string, league: string, finishedAt: number, game?: 'poe1' | 'poe2') =>
  ({
    id,
    direction: 'incoming',
    player: 'SynBuyer',
    request: { kind: 'item', league, item: 'Syn Item', price: null },
    finishedAt,
    outcome: 'completed',
    ...(game ? { game } : {}),
  }) as unknown as HistoryEntry;

const entries = [
  entry('a', 'Now', 300, 'poe1'),
  entry('b', 'Old', 100, 'poe1'),
  entry('c', 'Old', 150), // from before trades noted their game
  entry('d', 'Old', 200, 'poe2'),
  entry('e', '', 50, 'poe1'),
];

describe('trade league data', () => {
  it('counts trades per league of one game, old entries without a game included', () => {
    expect(tradeLeagues(entries, 'poe1')).toEqual([
      { league: 'Now', count: 1, lastAt: 300 },
      { league: 'Old', count: 2, lastAt: 150 },
      { league: '', count: 1, lastAt: 50 },
    ]);
  });

  it('drops only the given leagues of that game', () => {
    expect(dropTradeLeagues(entries, 'poe1', ['Old', '']).map((e) => e.id)).toEqual(['a', 'd']);
  });
});
