import { describe, expect, it } from 'vitest';
import { atLeast } from './numbers';

describe('atLeast', () => {
  it('matches exactly the integers >= n between fixed bounds (1..999)', () => {
    for (const n of [1, 5, 9, 10, 19, 20, 55, 89, 99, 100, 120, 199, 999]) {
      const re = new RegExp(`^\\+${atLeast(n)}%$`);
      for (let v = 0; v <= 999; v++) expect(re.test(`+${v}%`), `${n} vs ${v}`).toBe(v >= n);
    }
  });

  it('with \\d and an open left side, never matches smaller numbers', () => {
    for (const n of [5, 10, 25, 30, 99]) {
      const re = new RegExp(`${atLeast(n, { digit: '\\d', maxDigits: 2 })}% inc`);
      for (let v = 0; v <= 99; v++) {
        expect(re.test(`Adds ${v}% increased`), `${n} vs ${v}`).toBe(v >= n);
      }
    }
  });

  it('keeps output short', () => {
    expect(atLeast(80)).toBe('([1-9]..|9.|8.)');
    expect(atLeast(25, { digit: '\\d', maxDigits: 2 })).toBe('([3-9]\\d|2[5-9])');
    expect(atLeast(1, { maxDigits: 1 })).toBe('[1-9]');
    expect(atLeast(9, { maxDigits: 1 })).toBe('9');
  });

  it('rejects out-of-range input', () => {
    expect(() => atLeast(0)).toThrow();
    expect(() => atLeast(1000)).toThrow();
    expect(() => atLeast(10, { maxDigits: 1 })).toThrow();
  });
});
