import type { TradeListing } from '@uberexile/domain/market';
import { describe, expect, it } from 'vitest';
import { isStale, rareInsight, trendInsight } from './detail-insight';

const NOW = Date.parse('2026-12-22T18:00:00Z');
const DAY = 86_400_000;
const listing = (amount: number, daysOld: number, currency = 'chaos') =>
  ({
    id: `${amount}-${daysOld}`,
    price: { amount, currency },
    indexed: new Date(NOW - daysOld * DAY).toISOString(),
  }) as TradeListing;
const trade = (listings: TradeListing[], minChaos: number | null, medianChaos: number | null) => ({
  listings,
  summary: { minChaos, medianChaos },
  divineChaos: 180,
});

describe('rareInsight', () => {
  it('warns when the cheapest listings are old and names the first fresh one', () => {
    const t = trade([listing(28, 4.5), listing(30, 6), listing(34, 0.1), listing(43, 1)], 28, 43);
    expect(rareInsight(t, NOW)).toBe(
      'The two cheapest are 4 days old or more and may be gone. The first fresh listing is 34 c.',
    );
    expect(rareInsight(trade([listing(28, 5), listing(1, 0, 'divine')], 28, 90), NOW)).toBe(
      'The cheapest is 5 days old and may be gone. The first fresh listing is 180 c.',
    );
  });

  it('says when every listing is old', () => {
    expect(rareInsight(trade([listing(5, 9), listing(6, 4)], 5, 6), NOW)).toBe(
      'All 2 first listings are 4 days old or more and may be gone.',
    );
  });

  it('else compares the cheapest with the median, and stays quiet when close', () => {
    expect(rareInsight(trade([listing(20, 0), listing(40, 1)], 20, 40), NOW)).toBe(
      'The cheapest is 50% under the median of the first 2.',
    );
    expect(rareInsight(trade([listing(39, 0), listing(40, 1)], 39, 40), NOW)).toBeNull();
  });

  it('greys a listing from four days on', () => {
    expect(isStale(new Date(NOW - 4 * DAY).toISOString(), NOW)).toBe(true);
    expect(isStale(new Date(NOW - 3.9 * DAY).toISOString(), NOW)).toBe(false);
  });
});

describe('trendInsight', () => {
  const pts = (...chaos: number[]) => chaos.map((c) => ({ chaos: c }));

  it('places the last price against the high and low of the series', () => {
    expect(trendInsight(pts(10, 11, 12), 7)).toBe('At its highest in 7 days.');
    expect(trendInsight(pts(12, 11, 10), 30)).toBe('At its lowest in 30 days.');
    expect(trendInsight(pts(10, 20, 15), 7)).toBe('25% under its 7-day high of 20 c.');
    expect(trendInsight(pts(10, 20, 19.5), 7)).toBe('Close to its 7-day high of 20 c.');
    expect(trendInsight(pts(12, 12, 12), 7)).toBe('Steady at 12 c for 7 days.');
    expect(trendInsight(pts(12, 13), 7)).toBeNull();
  });
});
