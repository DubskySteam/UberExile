import { describe, expect, it } from 'vitest';
import { overflowLabel, overflowOf } from './overflow';

const box = (scrollHeight: number, scrollWidth = 800) => ({
  scrollHeight,
  clientHeight: 600,
  scrollWidth,
  clientWidth: 800,
});

describe('overflowOf', () => {
  it('fits', () => {
    expect(overflowOf(box(600))).toBeNull();
    expect(overflowOf(box(400))).toBeNull();
  });

  it('ignores 1 px rounding', () => {
    expect(overflowOf(box(601, 801))).toBeNull();
  });

  it('reports vertical and horizontal overflow', () => {
    expect(overflowOf(box(720))).toEqual({ down: 120, right: 0 });
    expect(overflowOf(box(600, 840))).toEqual({ down: 0, right: 40 });
    expect(overflowOf(box(650, 900))).toEqual({ down: 50, right: 100 });
  });
});

describe('overflowLabel', () => {
  it('names each direction', () => {
    expect(overflowLabel({ down: 120, right: 0 })).toBe('overflows ↓ 120 px');
    expect(overflowLabel({ down: 5, right: 40 })).toBe('overflows ↓ 5 px → 40 px');
  });
});
