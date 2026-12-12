import { MAP_MOD_SETS } from '@uberexile/domain/regex';
import { describe, expect, it } from 'vitest';
import { MAP_SET_LABEL, mapsStateFor } from './map-sets';
import { DEFAULT_REGEX_SETTINGS } from './settings';

const maps = DEFAULT_REGEX_SETTINGS.maps;

describe('mapsStateFor', () => {
  it('keeps a draft that fits the game as it is', () => {
    const uber = { ...maps, set: 'uber' as const, want: ['a'], minQuantity: 80 };
    expect(mapsStateFor(uber, 'poe1')).toBe(uber);
    const waystone = { ...maps, set: 'waystone' as const, avoid: ['b'] };
    expect(mapsStateFor(waystone, 'poe2')).toBe(waystone);
    const tablet = { ...maps, set: 'tablet' as const, want: ['c'] };
    expect(mapsStateFor(tablet, 'poe2')).toBe(tablet);
  });

  it("starts the other game's draft over on this game's first set", () => {
    const fromPoe1 = { ...maps, set: 'uber' as const, want: ['a'], avoid: ['b'], minQuantity: 80 };
    expect(mapsStateFor(fromPoe1, 'poe2')).toMatchObject({
      set: 'waystone',
      want: [],
      avoid: [],
      minQuantity: 0,
    });
    const fromPoe2 = { ...maps, set: 'waystone' as const, want: ['a'] };
    expect(mapsStateFor(fromPoe2, 'poe1')).toMatchObject({ set: 'map', want: [] });
  });

  it('drops the minimum quantity where the game has no quantity filter', () => {
    const s = { ...maps, set: 'waystone' as const, want: ['a'], minQuantity: 70 };
    expect(mapsStateFor(s, 'poe2')).toEqual({ ...s, minQuantity: 0 });
  });

  it('names every set a game offers', () => {
    for (const sets of Object.values(MAP_MOD_SETS)) {
      for (const set of sets) expect(MAP_SET_LABEL[set]).toBeTruthy();
    }
  });
});
