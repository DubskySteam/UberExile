import { NinjaError } from '@uberexile/domain/market';
import { describe, expect, it } from 'vitest';
import { NINJA_STALE_MS, ninjaHistoryQuery, ninjaOverviewQuery } from './queries';

describe('ninjaOverviewQuery', () => {
  it('caches per game/league/type for 15 minutes', () => {
    const q = ninjaOverviewQuery('poe1', 'Standard', 'Currency');
    expect(q.queryKey).toEqual(['ninja', 'overview', 'poe1', 'Standard', 'Currency']);
    expect(q.staleTime).toBe(15 * 60_000);
    expect(NINJA_STALE_MS).toBe(900_000);
    expect(ninjaOverviewQuery('poe1', 'Hardcore', 'Currency').queryKey).not.toEqual(q.queryKey);
  });

  it('retries network/http errors, never schema or unsupported-game errors', () => {
    const retry = ninjaOverviewQuery('poe1', 'Standard', 'Currency').retry;
    if (typeof retry !== 'function') throw new Error('retry should be a function');
    expect(retry(0, new NinjaError('network', 'x'))).toBe(true);
    expect(retry(0, new NinjaError('http', 'x', 503))).toBe(true);
    expect(retry(2, new NinjaError('http', 'x', 503))).toBe(false);
    expect(retry(0, new NinjaError('schema', 'x'))).toBe(false);
    expect(retry(0, new NinjaError('unsupported-game', 'x'))).toBe(false);
  });
});

describe('ninjaHistoryQuery', () => {
  it('caches per entry for 15 minutes', () => {
    const q = ninjaHistoryQuery('poe1', 'Standard', 'Currency', 'divine-orb');
    expect(q.queryKey).toEqual(['ninja', 'history', 'poe1', 'Standard', 'Currency', 'divine-orb']);
    expect(q.staleTime).toBe(NINJA_STALE_MS);
  });
});
