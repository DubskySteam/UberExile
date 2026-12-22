import { describe, expect, it } from 'vitest';
import { formatAge, formatAgo, formatClock, formatDuration, formatElapsed } from './time';

describe('formatClock', () => {
  it('writes minutes unpadded and hours only when there are some', () => {
    expect(formatClock(45_000)).toBe('0:45');
    expect(formatClock(252_000)).toBe('4:12');
    expect(formatClock((3600 + 48 * 60 + 20) * 1000)).toBe('1:48:20');
    expect(formatClock(3_600_000 + 5_000)).toBe('1:00:05');
  });

  it('turns negative or invalid input into 0:00', () => {
    expect(formatClock(-5)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
  });
});

describe('formatDuration', () => {
  it('picks the two largest units', () => {
    expect(formatDuration(45_000)).toBe('45s');
    expect(formatDuration(250_000)).toBe('4m 10s');
    expect(formatDuration(4_320_000)).toBe('1h 12m');
    expect(formatDuration(-5)).toBe('0s');
    expect(formatDuration(Number.NaN)).toBe('0s');
  });
});

describe('formatElapsed', () => {
  it.each([
    [0, '00:00'],
    [-5, '00:00'],
    [250_000, '04:10'],
    [3_723_000, '1:02:03'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatElapsed(ms)).toBe(text);
  });
});

describe('formatAgo', () => {
  it.each([
    [0, 'now'],
    [59_000, 'now'],
    [120_000, '2m ago'],
    [3 * 3_600_000, '3h ago'],
    [2 * 86_400_000, '2d ago'],
    [-5_000, 'now'],
  ])('formatAgo(%i) = %s', (ms, expected) => expect(formatAgo(ms)).toBe(expected));
});

describe('formatAge', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  it.each([
    ['2026-11-30T11:48:00Z', '12 min'],
    ['2026-11-30T07:00:00Z', '5 h'],
    ['2026-11-28T13:00:00Z', '47 h'],
    ['2026-11-27T12:00:00Z', '3 d'],
    ['2026-11-30T12:05:00Z', '–'],
    ['not a date', '–'],
  ])('%s → %s', (iso, text) => expect(formatAge(iso, now)).toBe(text));
});
