import type { LogPattern } from '../types';

// ": Name (Witch) is now level 92" (no trailing period) and ": Name has been slain."
// Both are taken from other public log tools, not yet checked against our own logs.
// Character names have no spaces.
const LEVEL_UP_RE = /^: (\S+) \(([^)]+)\) is now level (\d+)$/;
const DIED_RE = /^: (\S+) has been slain\.$/;

export const characterLevelUpPattern: LogPattern = {
  id: 'character-level-up',
  games: ['poe1', 'poe2'],
  match(message) {
    const m = LEVEL_UP_RE.exec(message);
    if (!m) return null;
    const [, character = '', characterClass = '', level = ''] = m;
    return { type: 'character.level-up', character, characterClass, level: Number(level) };
  },
};

export const characterDiedPattern: LogPattern = {
  id: 'character-died',
  games: ['poe1', 'poe2'],
  match(message) {
    const character = DIED_RE.exec(message)?.[1];
    return character ? { type: 'character.died', character } : null;
  },
};
