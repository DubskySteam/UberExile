/** Every piece of game-specific logic takes a GameId. PoE1 is implemented first. */
export type GameId = 'poe1' | 'poe2';

export const GAME_IDS: readonly GameId[] = ['poe1', 'poe2'];

export const GAME_LABEL: Record<GameId, string> = {
  poe1: 'Path of Exile',
  poe2: 'Path of Exile 2',
};

export { GAME_PROFILES, type GameProfile, gameProfile } from './profiles';

export function isGameId(value: unknown): value is GameId {
  return value === 'poe1' || value === 'poe2';
}
