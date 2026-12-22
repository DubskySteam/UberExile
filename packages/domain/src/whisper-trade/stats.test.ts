import { describe, expect, it } from 'vitest';
import {
  byCurrencyRank,
  type HistoryEntry,
  parseTradeWhisper,
  recentDays,
  startOfDay,
  type TradeDirection,
  type TradeRequest,
  totalsByDay,
  totalsSince,
} from './index';

const req = (text: string): TradeRequest => {
  const r = parseTradeWhisper(text, 'poe1');
  if (!r) throw new Error('fixture');
  return r;
};
const item = (amount: number, currency: string) =>
  req(
    `Hi, I would like to buy your Goldrim Leather Cap listed for ${amount} ${currency} in Standard (stash tab "x"; position: left 1, top 1)`,
  );
const UNPRICED = req('Hi, I would like to buy your Goldrim Leather Cap in Standard');
const BULK = req("Hi, I'd like to buy your 100 Chaos Orb for my 1.5 Divine Orb in Standard.");

const entry = (
  id: string,
  request: TradeRequest,
  finishedAt: number,
  direction: TradeDirection = 'incoming',
): HistoryEntry => ({ id, direction, player: 'Bob', request, finishedAt });

// Local times, so the day boundaries match the machine's time zone.
const at = (day: number, hour: number) => new Date(2026, 10, day, hour).getTime();

describe('byCurrencyRank', () => {
  it('puts the most valuable currency first and the rest by name', () => {
    const list = [
      { currency: 'chaos', amount: 41 },
      { currency: 'alch', amount: 3 },
      { currency: 'divine', amount: 2 },
    ];
    expect(byCurrencyRank(list).map((a) => a.currency)).toEqual(['divine', 'chaos', 'alch']);
  });
});

describe('totalsSince', () => {
  const history = [
    entry('1', item(10, 'chaos'), at(21, 15)),
    entry('2', item(1, 'divine'), at(21, 14)),
    entry('3', item(4, 'chaos'), at(21, 13), 'outgoing'),
    entry('4', UNPRICED, at(21, 12)),
    entry('5', item(99, 'chaos'), at(20, 23)),
  ];

  it('counts every trade since the moment and sums currency per direction', () => {
    expect(totalsSince(history, startOfDay(at(21, 18)))).toEqual({
      trades: 4,
      earned: [
        { currency: 'chaos', amount: 10 },
        { currency: 'divine', amount: 1 },
      ],
      spent: [{ currency: 'chaos', amount: 4 }],
    });
  });

  it('is empty when nothing finished since then', () => {
    expect(totalsSince(history, at(22, 0))).toEqual({ trades: 0, earned: [], spent: [] });
  });
});

describe('recentDays', () => {
  it('returns one entry per day, oldest first, with empty days', () => {
    const days = recentDays(
      [entry('a', item(5, 'chaos'), at(21, 9)), entry('b', item(2, 'chaos'), at(19, 22))],
      4,
      at(21, 18),
    );
    expect(days.map((d) => [d.day, d.trades])).toEqual([
      ['2026-11-18', 0],
      ['2026-11-19', 1],
      ['2026-11-20', 0],
      ['2026-11-21', 1],
    ]);
    expect(days[3]?.earned).toEqual([{ currency: 'chaos', amount: 5 }]);
  });

  it('ignores trades older than the window', () => {
    const days = recentDays([entry('a', item(5, 'chaos'), at(10, 9))], 7, at(21, 18));
    expect(days).toHaveLength(7);
    expect(days.every((d) => d.trades === 0)).toBe(true);
  });
});

describe('totalsByDay', () => {
  // Fixed day keys so the test doesn't depend on the machine's time zone.
  const dayKey = (ms: number) => (ms < 1000 ? '2026-11-20' : '2026-11-21');

  it('one row per day, newest first; unpriced trades count but move no currency', () => {
    const days = totalsByDay(
      [
        entry('1', item(10, 'chaos'), 5),
        entry('2', item(2.5, 'chaos'), 6),
        entry('3', item(1, 'divine'), 7),
        entry('4', item(4, 'chaos'), 8, 'outgoing'),
        entry('5', BULK, 2000),
        entry('6', UNPRICED, 2001),
        entry('7', item(3, 'chaos'), 2002),
      ],
      dayKey,
    );
    expect(days).toEqual([
      {
        day: '2026-11-21',
        trades: 3,
        earned: [
          { currency: 'chaos', amount: 3 },
          { currency: 'divine', amount: 1.5 },
        ],
        spent: [],
      },
      {
        day: '2026-11-20',
        trades: 4,
        earned: [
          { currency: 'chaos', amount: 12.5 },
          { currency: 'divine', amount: 1 },
        ],
        spent: [{ currency: 'chaos', amount: 4 }],
      },
    ]);
  });

  it('empty history: no days', () => {
    expect(totalsByDay([])).toEqual([]);
  });
});
