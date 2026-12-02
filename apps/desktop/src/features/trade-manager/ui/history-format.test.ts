import type { HistoryEntry } from '@uberexile/domain/whisper-trade';
import { describe, expect, it } from 'vitest';
import { dayLabel, formatAmount, groupByDay } from './history-format';

const entry = (id: string, finishedAt: number) => ({ id, finishedAt }) as HistoryEntry;

describe('history format', () => {
  it('names today and yesterday, dates the rest', () => {
    expect(dayLabel('2026-11-21', '2026-11-21', '2026-11-20')).toBe('Today');
    expect(dayLabel('2026-11-20', '2026-11-21', '2026-11-20')).toBe('Yesterday');
    expect(dayLabel('2026-11-19', '2026-11-21', '2026-11-20')).toMatch(/19/);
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

  it('drops trailing zeros', () => {
    expect(formatAmount(2.5)).toMatch(/^2.5$/);
    expect(formatAmount(3)).toBe('3');
  });
});
