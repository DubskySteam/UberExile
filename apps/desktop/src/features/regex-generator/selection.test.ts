import { describe, expect, it } from 'vitest';
import {
  addSocket,
  chainOf,
  MARK_STOPS,
  markForKey,
  modMark,
  removeSocketAt,
  setModMark,
  toggleChip,
} from './selection';
import { DEFAULT_REGEX_SETTINGS } from './settings';

const maps = DEFAULT_REGEX_SETTINGS.maps;

describe('setModMark', () => {
  it('moves a mod between avoid, neither and want, never in both lists', () => {
    const w = setModMark(maps, 'x', 'want');
    expect(modMark(w, 'x')).toBe('want');
    const a = setModMark(w, 'x', 'avoid');
    expect(a).toMatchObject({ want: [], avoid: ['x'] });
    expect(setModMark(a, 'y', 'want')).toMatchObject({ want: ['y'], avoid: ['x'] });
    expect(modMark(setModMark(a, 'x', null), 'x')).toBeNull();
  });
});

describe('markForKey', () => {
  it('steps the switch with the arrows, stops at the ends and jumps with Home and End', () => {
    expect(markForKey(null, 'ArrowLeft')).toBe('avoid');
    expect(markForKey('avoid', 'ArrowLeft')).toBe('avoid');
    expect(markForKey('avoid', 'ArrowRight')).toBeNull();
    expect(markForKey(null, 'ArrowDown')).toBe('want');
    expect(markForKey('want', 'ArrowRight')).toBe('want');
    expect(markForKey('want', 'Home')).toBe('avoid');
    expect(markForKey('avoid', 'End')).toBe('want');
    expect(markForKey(null, 'Enter')).toBeUndefined();
    expect(MARK_STOPS).toEqual(['avoid', null, 'want']);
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
