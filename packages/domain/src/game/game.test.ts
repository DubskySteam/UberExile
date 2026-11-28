import { describe, expect, it } from 'vitest';
import { GAME_IDS, GAME_LABEL, isGameId } from './index';

describe('game ids', () => {
  it('labels every game', () => {
    expect(Object.keys(GAME_LABEL).sort()).toEqual([...GAME_IDS].sort());
  });

  it('recognises only known ids', () => {
    for (const id of GAME_IDS) expect(isGameId(id)).toBe(true);
    for (const bad of ['POE1', 'poe3', '', null, undefined, 1]) expect(isGameId(bad)).toBe(false);
  });
});
