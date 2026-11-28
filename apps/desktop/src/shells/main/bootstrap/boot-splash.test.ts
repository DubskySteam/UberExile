import { describe, expect, it } from 'vitest';
import { MIN_SPLASH_MS, remainingSplashMs } from './boot-splash';

describe('remainingSplashMs', () => {
  it('waits out the rest of the minimum time', () => {
    expect(remainingSplashMs(0, 300)).toBe(MIN_SPLASH_MS - 300);
    expect(remainingSplashMs(100, 400, 1000)).toBe(700);
  });

  it('is 0 once the minimum has passed', () => {
    expect(remainingSplashMs(0, MIN_SPLASH_MS)).toBe(0);
    expect(remainingSplashMs(0, 5000)).toBe(0);
  });
});
