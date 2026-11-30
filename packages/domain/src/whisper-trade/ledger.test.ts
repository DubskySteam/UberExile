import { describe, expect, it } from 'vitest';
import {
  appendHistory,
  dailyTotals,
  type HistoryEntry,
  localDay,
  MAX_HISTORY,
  parseTradeWhisper,
  sanitizeHistory,
  type TradeDirection,
  type TradeRequest,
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

// Fixed day keys so the test doesn't depend on the machine's time zone.
const dayKey = (ms: number) => (ms < 1000 ? '2026-11-20' : '2026-11-21');

describe('appendHistory', () => {
  it('adds newest first and skips known ids', () => {
    const a = entry('a', item(1, 'chaos'), 1);
    const b = entry('b', item(2, 'chaos'), 2);
    const h1 = appendHistory([], [a]);
    const h2 = appendHistory(h1, [b, a, b]);
    expect(h2.map((e) => e.id)).toEqual(['b', 'a']);
    expect(appendHistory(h2, [a])).toEqual(h2);
  });

  it(`keeps the newest ${MAX_HISTORY}`, () => {
    const many = Array.from({ length: MAX_HISTORY + 10 }, (_, i) => entry(`e${i}`, UNPRICED, i));
    const h = appendHistory([], many);
    expect(h).toHaveLength(MAX_HISTORY);
    expect(h[0]?.id).toBe(`e${MAX_HISTORY + 9}`);
  });
});

describe('dailyTotals', () => {
  it('sums per day and currency; earned = incoming, spent = outgoing', () => {
    const totals = dailyTotals(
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
    expect(totals).toEqual([
      { day: '2026-11-21', currency: 'chaos', earned: 3, spent: 0, trades: 1 },
      { day: '2026-11-21', currency: 'divine', earned: 1.5, spent: 0, trades: 1 },
      { day: '2026-11-20', currency: 'chaos', earned: 12.5, spent: 4, trades: 3 },
      { day: '2026-11-20', currency: 'divine', earned: 1, spent: 0, trades: 1 },
    ]);
  });

  it('empty history → no totals', () => {
    expect(dailyTotals([])).toEqual([]);
  });

  it('localDay formats the local calendar day', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
  });
});

describe('sanitizeHistory', () => {
  it('keeps valid entries and drops junk', () => {
    const good = entry('a', item(1, 'chaos'), 1);
    expect(sanitizeHistory([good, null, { id: 1 }, { ...good, request: { kind: 'x' } }])).toEqual([
      good,
    ]);
    expect(sanitizeHistory('nope')).toEqual([]);
  });
});
