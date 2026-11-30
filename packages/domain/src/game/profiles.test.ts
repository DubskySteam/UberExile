import { describe, expect, it } from 'vitest';
import { GAME_IDS } from './index';
import { GAME_PROFILES, gameProfile } from './profiles';

describe('game profiles', () => {
  it('has exactly one profile per game', () => {
    expect(Object.keys(GAME_PROFILES).sort()).toEqual([...GAME_IDS].sort());
    for (const id of GAME_IDS) expect(gameProfile(id)).toBe(GAME_PROFILES[id]);
  });

  it('gives every game its own install folder, because PoE2 reuses the exe names', () => {
    const folders = GAME_IDS.map((id) => gameProfile(id).installFolder.toLowerCase());
    expect(new Set(folders).size).toBe(GAME_IDS.length);
  });

  it('lists unique launchable exes that match the exe prefix', () => {
    for (const id of GAME_IDS) {
      const { exePrefix, exes } = gameProfile(id);
      expect(exes.length).toBeGreaterThan(0);
      expect(new Set(exes.map((e) => e.toLowerCase())).size).toBe(exes.length);
      for (const exe of exes) {
        expect(exe.toLowerCase().startsWith(exePrefix.toLowerCase())).toBe(true);
        expect(exe.toLowerCase().endsWith('.exe')).toBe(true);
      }
    }
  });

  it('never lists a stub as launchable', () => {
    for (const id of GAME_IDS) {
      const { exes, stubExes } = gameProfile(id);
      const launchable = new Set(exes.map((e) => e.toLowerCase()));
      for (const stub of stubExes) {
        expect(stub).toBe(stub.toLowerCase());
        expect(launchable.has(stub)).toBe(false);
      }
    }
  });
});
