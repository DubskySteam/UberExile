import { describe, expect, it } from 'vitest';
import { formatClock } from '@/shared/lib/time';
import { formatSplit } from './format';
import type { WidgetRun } from './state';
import { widgetClock } from './widget-view';

const t = (clock: string) =>
  clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) * 1000;

// Run 3 of the page's design, in act 7, its last log line a minute ago.
const run: WidgetRun = {
  status: 'live',
  number: 3,
  category: 'SC',
  act: 7,
  zone: 'The Chamber of Sins',
  activeMs: t('3:11:47'),
  lastAt: 1_000_000,
  paused: false,
  endedHere: false,
  actStart: t('3:05:09'),
  bestSegment: t('38:25'),
  bestRunAct: { start: t('3:09:15'), segment: t('38:25') },
  delta: -t('4:06'),
  rows: [],
  best: t('5:58:30'),
  sumOfBest: t('5:47:45'),
};

describe('widgetClock', () => {
  it('ticks from the last log line, with the act and the best run in it', () => {
    const c = widgetClock(run, 1_000_000 + 60_000);
    expect([formatSplit(c.elapsed), formatClock(c.segment)]).toEqual(['3:12:47', '7:38']);
    expect(Math.round(c.fill * 100)).toBe(20);
    expect(Math.round((c.bestAt ?? 0) * 100)).toBe(9);
  });

  it('runs on through an hour without a log line, and stands while paused', () => {
    expect(formatSplit(widgetClock(run, 1_000_000 + 3_600_000).elapsed)).toBe('4:11:47');
    const paused = { ...run, paused: true };
    expect(formatSplit(widgetClock(paused, 1_000_000 + 3_600_000).elapsed)).toBe('3:11:47');
  });

  it('has no best run to place without one', () => {
    const first = { ...run, bestSegment: null, bestRunAct: null };
    expect(widgetClock(first, 1_000_000)).toMatchObject({ fill: 0, bestAt: null });
  });
});
