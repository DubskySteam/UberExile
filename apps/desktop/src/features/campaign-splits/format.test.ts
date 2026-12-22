import { describe, expect, it } from 'vitest';
import { formatDelta, formatSplit } from './format';

describe('formatSplit', () => {
  it('always shows the hour', () => {
    expect(formatSplit(20 * 60_000 + 31_000)).toBe('0:20:31');
    expect(formatSplit(12 * 3_600_000 + 31 * 60_000 + 56_000)).toBe('12:31:56');
    expect(formatSplit(-5)).toBe('0:00:00');
  });
});

describe('formatDelta', () => {
  it('signs the gap to the best run', () => {
    expect(formatDelta(-99_000)).toBe('−1:39');
    expect(formatDelta(66_000)).toBe('+1:06');
    expect(formatDelta(400)).toBe('0:00');
    expect(formatDelta(-400)).toBe('0:00');
  });
});
