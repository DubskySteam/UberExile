import { describe, expect, it } from 'vitest';
import type { SearchTerm } from './search';
import {
  buildVendorSearch,
  gemLevels,
  linkedColours,
  linkedSockets,
  movementSpeed,
} from './vendor';

// Synthetic item lines (clipboard line formats, mod text from RePoE).
const matches = (term: SearchTerm, line: string) => new RegExp(term.pattern, 'i').test(line);

describe('linkedSockets', () => {
  it.each([
    [3, 'Sockets: R-G-B ', true],
    [3, 'Sockets: R-G B-B', false],
    [3, 'Sockets: R-R-R-R B', true],
    [4, 'Sockets: R-G-B B', false],
    [4, 'Sockets: R-G-B-B', true],
    [4, 'Sockets: R-G B-B-W-G', true],
    [5, 'Sockets: R-G-B-B G', false],
    [5, 'Sockets: R-G-B-B-G W', true],
    [6, 'Sockets: R-G-B-B-G W', false],
    [6, 'Sockets: R-G-B-B-G-W', true],
    [3, 'Two-Toned Boots', false],
    [3, 'Physical Damage: 10-20', false],
    [4, 'Physical Damage: 10-20', false],
  ] as const)('%iL on "%s" → %s', (n, line, expected) => {
    expect(matches(linkedSockets(n, 'poe1'), line)).toBe(expected);
  });

  it('uses the community-tested patterns and validates input', () => {
    expect([3, 4, 5, 6].map((n) => linkedSockets(n, 'poe1').pattern)).toEqual([
      '-[rgbw]-',
      '-\\w-.-',
      '(-\\w){4}',
      '(-\\w){5}',
    ]);
    expect(() => linkedSockets(2, 'poe1')).toThrow();
    expect(() => linkedSockets(3, 'poe2')).toThrow();
  });
});

describe('linkedColours', () => {
  it.each([
    ['rgb', 'Sockets: R-G-B ', true],
    ['rgb', 'Sockets: B-R-G', true],
    ['rgb', 'Sockets: G-B-R-R', true],
    ['rgb', 'Sockets: R-G B', false],
    ['rgb', 'Sockets: R-R-G', false],
    ['rg', 'Sockets: G-R B', true],
    ['rrg', 'Sockets: R-G-R', true],
    ['rrg', 'Sockets: R-G-G', false],
  ] as const)('%s on "%s" → %s', (colours, line, expected) => {
    expect(matches(linkedColours(colours, 'poe1'), line)).toBe(expected);
  });

  it('lists each distinct order once', () => {
    expect(linkedColours('rgb', 'poe1').pattern.split('|')).toHaveLength(6);
    expect(linkedColours('RRG', 'poe1').pattern).toBe('r-r-g|r-g-r|g-r-r');
    expect(() => linkedColours('rx', 'poe1')).toThrow();
    expect(() => linkedColours('r', 'poe1')).toThrow();
    expect(() => linkedColours('rgbwr', 'poe1')).toThrow();
    // PoE2 items have no linked sockets.
    expect(() => linkedColours('rgb', 'poe2')).toThrow();
  });
});

describe('movementSpeed', () => {
  it.each([
    [25, '25% increased Movement Speed', true],
    [25, '30% increased Movement Speed', true],
    [25, '24% increased Movement Speed', false],
    [25, '15% increased Movement Speed', false],
    [10, "10% increased Movement Speed if you haven't been Hit Recently", true],
    [10, '30% increased Damage with Movement Skills', false],
    [10, '20% reduced Movement Speed', false],
    [10, '25% increased Mana Regeneration Rate', false],
  ] as const)('>= %i on "%s" → %s', (min, line, expected) => {
    expect(matches(movementSpeed(min, 'poe1'), line)).toBe(expected);
  });
});

describe('gemLevels', () => {
  it.each([
    [1, '+1 to Level of Socketed Gems', true],
    [1, '+2 to Level of all Fire Spell Skill Gems', true],
    [2, '+1 to Level of Socketed Bow Gems', false],
    [2, '+2 to Level of Socketed Minion Gems', true],
    [1, '+25 to maximum Life', false],
    [1, '+12% to Lightning Resistance', false],
  ] as const)('>= %i on "%s" → %s', (min, line, expected) => {
    expect(matches(gemLevels(min, 'poe1'), line)).toBe(expected);
  });
});

describe('buildVendorSearch', () => {
  it('ORs all wishes into one quoted term', () => {
    const r = buildVendorSearch(
      [linkedSockets(4, 'poe1'), movementSpeed(25, 'poe1'), gemLevels(1, 'poe1')],
      'poe1',
    );
    expect(r.query).toBe('"-\\w-.-|([3-9]\\d|2[5-9])% i\\w+ mov|\\+[1-9] to le"');
    expect(buildVendorSearch([linkedSockets(3, 'poe1')], 'poe1').query).toBe('"-[rgbw]-"');
    expect(r.fits).toBe(true);
    expect(buildVendorSearch([], 'poe1').query).toBe('');
  });

  it('keeps common combos under the limit', () => {
    const combos: SearchTerm[][] = [
      [linkedColours('rgb', 'poe1'), linkedSockets(4, 'poe1')],
      [linkedSockets(3, 'poe1'), movementSpeed(20, 'poe1')],
      [movementSpeed(30, 'poe1'), gemLevels(1, 'poe1')],
    ];
    for (const terms of combos) expect(buildVendorSearch(terms, 'poe1').fits).toBe(true);
  });

  it('fits the chromatic recipe plus movement speed in the 250-char limit', () => {
    const r = buildVendorSearch([linkedColours('rgb', 'poe1'), movementSpeed(25, 'poe1')], 'poe1');
    expect(r.fits).toBe(true);
  });

  it('reports when a selection is too long', () => {
    const r = buildVendorSearch(
      [linkedColours('rgbw', 'poe1'), linkedColours('rrgb', 'poe1'), linkedColours('ggbw', 'poe1')],
      'poe1',
    );
    expect(r.length).toBeGreaterThan(250);
    expect(r.fits).toBe(false);
  });
});
