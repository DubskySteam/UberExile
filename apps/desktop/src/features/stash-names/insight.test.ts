import { describe, expect, it } from 'vitest';
import { stashInsight } from './insight';
import { DEFAULT_STASH_NAMES_SETTINGS } from './settings';
import type { ThemeState } from './theme';

const tested: ThemeState = { ...DEFAULT_STASH_NAMES_SETTINGS, left: 'crown', style: 'plain' };

describe('stashInsight', () => {
  it('says all names fit and how long the longest is', () => {
    expect(stashInsight('poe1', ['Maps', 'Divination', ''], tested)).toBe(
      'All 2 names fit. The longest, Divination, uses 10 of 31 characters.',
    );
    expect(stashInsight('poe1', ['Maps'], tested)).toBe(
      'The name fits: it uses 4 of 31 characters.',
    );
  });

  it('a name that is too long comes first', () => {
    const long = 'x'.repeat(33);
    expect(stashInsight('poe1', ['Maps', long], tested)).toBe(
      `${long} uses 33 of 31 characters: shorten it.`,
    );
    expect(stashInsight('poe1', [long, `${long}y`], tested)).toMatch(/^2 names are over 31/);
  });

  it('then what may not show in game', () => {
    const typed = { ...tested, customLeft: '꧁' };
    expect(stashInsight('poe1', ['Maps'], typed)).toBe(
      'Typed-in marks are not checked; test them in game.',
    );
  });

  it('nothing without a name', () => {
    expect(stashInsight('poe1', ['', ''], tested)).toBeNull();
  });
});
