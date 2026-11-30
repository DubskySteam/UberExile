import { describe, expect, it } from 'vitest';
import { NINJA_SITES } from './games';
import { ninjaOverviewUrl } from './ninja';
import { ninjaHistoryUrl } from './ninja-history';

describe('poe.ninja per game', () => {
  it('uses poe.ninja for PoE1 only', () => {
    expect(NINJA_SITES.poe1).not.toBeNull();
    expect(NINJA_SITES.poe2).toBeNull();
  });

  it('builds no API URLs for a game without poe.ninja support', () => {
    expect(ninjaOverviewUrl('poe2', 'Standard', 'Currency')).toBeNull();
    expect(ninjaHistoryUrl('poe2', 'Standard', 'Currency', 'divine-orb')).toBeNull();
  });
});
