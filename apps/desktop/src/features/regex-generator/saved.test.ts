import { describe, expect, it } from 'vitest';
import { mapInsight, matchingPreset, presetSummary } from './saved';
import { DEFAULT_REGEX_SETTINGS, type Preset } from './settings';

const { maps, vendor } = DEFAULT_REGEX_SETTINGS;
const juicy: Preset = {
  id: 'a',
  name: 'T16 juicy',
  tab: 'maps',
  state: { ...maps, avoid: ['r1', 'r2'], want: ['p'], minQuantity: 70 },
};

describe('presetSummary', () => {
  it('counts avoided and wanted mods, the quantity minimum among the wanted', () => {
    expect(presetSummary(juicy)).toBe('Maps · 2 avoided, 2 wanted');
    expect(presetSummary({ ...juicy, state: { ...maps, set: 'uber', avoid: ['x'] } })).toBe(
      'Tier 17 maps · 1 avoided',
    );
    expect(presetSummary({ ...juicy, state: maps })).toBe('Maps · nothing picked');
  });

  it('names what a vendor or custom search looks for', () => {
    expect(
      presetSummary({ id: 'v', name: 'RGB', tab: 'vendor', state: { ...vendor, colours: 'rgb' } }),
    ).toBe('Vendor · three linked colours');
    expect(
      presetSummary({
        id: 'v',
        name: 'Boots',
        tab: 'vendor',
        state: { ...vendor, links: 4, movementSpeed: 20 },
      }),
    ).toBe('Vendor · 4-link, 20% movement speed');
    const term = { id: 't', text: 'x', op: 'and' as const, regex: false };
    expect(presetSummary({ id: 'c', name: 'C', tab: 'custom', state: { terms: [term] } })).toBe(
      'Custom · 1 term',
    );
  });
});

describe('matchingPreset', () => {
  it('finds the saved search equal to the current one on the same tab', () => {
    expect(matchingPreset([juicy], { tab: 'maps', state: { ...juicy.state } })?.name).toBe(
      'T16 juicy',
    );
    expect(matchingPreset([juicy], { tab: 'maps', state: { ...juicy.state, want: [] } })).toBe(
      undefined,
    );
    expect(matchingPreset([juicy], { tab: 'vendor', state: vendor })).toBe(undefined);
  });
});

describe('mapInsight', () => {
  it('names left-out mods first, then the mods the string also hits', () => {
    expect(mapInsight(['Area is a maze'], ['b'])).toBe(
      '“Area is a maze” has no text of its own, so the string leaves it out. The string also highlights “b”: its text contains a mod you picked.',
    );
    expect(mapInsight(['a', 'b', 'c'], [])).toBe(
      '“a” and 2 more have no text of their own, so the string leaves them out.',
    );
    expect(mapInsight([], ['Monsters reflect 18% of Elemental Damage'])).toBe(
      'The string also highlights “Monsters reflect 18% of Elemental Damage”: its text contains a mod you picked.',
    );
    expect(mapInsight([], ['a', 'b'])).toBe(
      'The string also highlights “a” and 1 more: their text contains a mod you picked.',
    );
    expect(mapInsight([], [])).toBeNull();
  });
});
