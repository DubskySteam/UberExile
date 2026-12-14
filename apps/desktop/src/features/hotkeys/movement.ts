// PoE 2 moves with W, A, S and D and reads those keys directly, so a hotkey on one of them
// still reaches the game (the character takes a step). Pure; the binding editor warns about it.
import type { GameId } from '@uberexile/domain';

const MOVEMENT_KEYS: Readonly<Record<GameId, ReadonlySet<string>>> = {
  poe1: new Set(),
  poe2: new Set(['W', 'A', 'S', 'D']),
};

/** The movement key `accelerator` ends in for `game` ("D" for "Alt+D"), else null. */
export function movementKey(accelerator: string | null, game: GameId): string | null {
  const key = accelerator?.split('+').at(-1)?.trim().toUpperCase();
  return key && MOVEMENT_KEYS[game].has(key) ? key : null;
}
