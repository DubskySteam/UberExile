import { busiestDay, type HistoryEntry, localDay } from '@uberexile/domain/whisper-trade';
import { describe, expect, it } from 'vitest';
import {
  bestDayInsight,
  dayLabel,
  formatAmount,
  formatShort,
  formatSpoken,
  groupByDay,
  salesPerDay,
  weekdayOf,
} from './history-format';

const entry = (id: string, finishedAt: number) => ({ id, finishedAt }) as HistoryEntry;

/** A finished trade at `at`, sold (incoming) unless `bought`. */
const trade = (at: number, amount: number, currency: string, bought = false): HistoryEntry => ({
  id: `t${at}`,
  direction: bought ? 'outgoing' : 'incoming',
  player: 'P',
  request: {
    kind: 'item',
    item: 'Item',
    price: { amount, currency },
    league: 'Standard',
    stash: null,
    note: null,
  },
  finishedAt: at,
});

const NOW = new Date(2026, 11, 22, 18, 0).getTime();
const daysAgo = (n: number, hour = 12) => new Date(2026, 11, 22 - n, hour).getTime();

describe('history format', () => {
  it('names today, the weekday within the last week, and dates the rest', () => {
    expect(dayLabel('2026-12-22', '2026-12-22')).toBe('Today');
    expect(dayLabel('2026-12-21', '2026-12-22')).toBe(`${weekdayOf('2026-12-21')} 21`);
    expect(dayLabel('2026-12-10', '2026-12-22')).toMatch(/10/);
  });

  it('groups consecutive entries of a day', () => {
    const groups = groupByDay([entry('a', 30), entry('b', 25), entry('c', 5)], (ms) =>
      ms >= 20 ? 'd2' : 'd1',
    );
    expect(groups.map((g) => [g.day, g.entries.map((e) => e.id)])).toEqual([
      ['d2', ['a', 'b']],
      ['d1', ['c']],
    ]);
  });

  it('drops trailing zeros and writes amounts short or for a sentence', () => {
    expect(formatAmount(2.5)).toMatch(/^2.5$/);
    expect(formatAmount(3)).toBe('3');
    const list = [
      { currency: 'chaos', amount: 41 },
      { currency: 'divine', amount: 2 },
    ];
    expect(formatShort(list)).toBe('2 div 41 c');
    expect(formatSpoken(list)).toBe('2 divine and 41 chaos');
    expect(formatSpoken([...list, { currency: 'alch', amount: 3 }])).toBe(
      '2 divine, 41 chaos and 3 alch',
    );
  });
});

describe('the last 7 days of sales', () => {
  const history = [
    trade(daysAgo(0), 2, 'divine'),
    trade(daysAgo(1, 10), 1, 'divine'),
    trade(daysAgo(1, 11), 20, 'chaos'),
    trade(daysAgo(1, 9), 5, 'chaos', true),
    trade(daysAgo(7), 9, 'divine'),
  ];

  it('totals each day, sales only, empty days included and older days left out', () => {
    const days = salesPerDay(history, NOW, localDay);
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.trades)).toEqual([0, 0, 0, 0, 0, 2, 1]);
    expect(days[5]?.earned).toEqual([
      { currency: 'chaos', amount: 20 },
      { currency: 'divine', amount: 1 },
    ]);
  });

  it('names the best day with its sales and earnings', () => {
    const days = salesPerDay(history, NOW, localDay);
    const today = localDay(NOW);
    expect(bestDayInsight(busiestDay(days), today)).toBe(
      `${weekdayOf(localDay(daysAgo(1)))} was your best day: 2 sales, 1 divine and 20 chaos.`,
    );
    expect(bestDayInsight(days[6] ?? null, today)).toBe(
      'Today is your best day: 1 sale, 2 divine.',
    );
    expect(bestDayInsight(null, today)).toBeNull();
  });
});
