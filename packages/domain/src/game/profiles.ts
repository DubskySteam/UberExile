import type { GameId } from './index';
import profiles from './profiles.json';

/**
 * How a game is installed on disk: the single source for exe and folder names. PoE2 reuses
 * the PoE1 exe names, so only the install folder tells the games apart.
 */
export interface GameProfile {
  /** Install folder name, the same for Steam (`steamapps/common/<folder>`) and standalone. */
  readonly installFolder: string;
  /** Every game exe starts with this, compared case-insensitively. */
  readonly exePrefix: string;
  /** Exe names tried in an install folder, in launch order. */
  readonly exes: readonly string[];
  /** Compatibility stubs next to the game (lower case). They are not the game and never launched. */
  readonly stubExes: readonly string[];
}

export const GAME_PROFILES: Readonly<Record<GameId, GameProfile>> = profiles;

export function gameProfile(game: GameId): GameProfile {
  return GAME_PROFILES[game];
}
