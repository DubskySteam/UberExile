import { describe, expect, it } from 'vitest';
import { nextAfterCopy } from './store';

describe('nextAfterCopy', () => {
  it('moves on past the copied tab', () => {
    expect(nextAfterCopy(0, 0, 8)).toBe(1);
    expect(nextAfterCopy(2, 4, 8)).toBe(5);
  });

  it('never moves back when an earlier tab is copied again', () => {
    expect(nextAfterCopy(5, 1, 8)).toBe(5);
  });

  it('stops at the tab count, also after tabs were removed', () => {
    expect(nextAfterCopy(7, 7, 8)).toBe(8);
    expect(nextAfterCopy(9, 2, 6)).toBe(6);
  });
});
