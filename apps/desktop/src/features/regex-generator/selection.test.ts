import { describe, expect, it } from 'vitest';
import {
  addSocket,
  chainOf,
  modMark,
  removeSocketAt,
  toggleChip,
  toggleModMark,
} from './selection';
import { DEFAULT_REGEX_SETTINGS } from './settings';

const maps = DEFAULT_REGEX_SETTINGS.maps;

describe('toggleModMark', () => {
  it('selects want or avoid with one click and clears on a second click of the same side', () => {
    const w = toggleModMark(maps, 'x', 'want');
    expect(modMark(w, 'x')).toBe('want');
    expect(modMark(toggleModMark(w, 'x', 'want'), 'x')).toBeNull();
  });

  it('switches sides without ever being in both lists', () => {
    const a = toggleModMark(toggleModMark(maps, 'x', 'want'), 'x', 'avoid');
    expect(a).toMatchObject({ want: [], avoid: ['x'] });
    expect(toggleModMark(a, 'y', 'want')).toMatchObject({ want: ['y'], avoid: ['x'] });
  });
});

describe('socket chain', () => {
  it('adds up to 4 sockets and removes by index', () => {
    let c = '';
    for (const s of ['r', 'g', 'b', 'w', 'r'] as const) c = addSocket(c, s);
    expect(c).toBe('rgbw');
    expect(removeSocketAt(c, 1)).toBe('rbw');
  });

  it('reads stored strings leniently', () => {
    expect(chainOf('RgX b')).toEqual(['r', 'g', 'b']);
  });
});

describe('toggleChip', () => {
  it('selects a value and turns it off on a second click', () => {
    expect(toggleChip(0, 25)).toBe(25);
    expect(toggleChip(25, 30)).toBe(30);
    expect(toggleChip(30, 30)).toBe(0);
  });
});
