import type { GameId } from '../../game';

export const NINJA_POE1_BASE = 'https://poe.ninja/poe1/api/economy';
export const NINJA_POE1_PAGE_BASE = 'https://poe.ninja/poe1/economy';

export interface NinjaSite {
  /** JSON API root (overviews and price history). */
  readonly apiBase: string;
  /** Root of the browser pages we link to. */
  readonly pageBase: string;
}

/**
 * poe.ninja per game, or null when we can't use it yet. PoE2 has poe.ninja pages too, but its API
 * paths and response shapes haven't been checked, so PoE2 prices stay off until they are.
 */
export const NINJA_SITES: Readonly<Record<GameId, NinjaSite | null>> = {
  poe1: { apiBase: NINJA_POE1_BASE, pageBase: NINJA_POE1_PAGE_BASE },
  poe2: null,
};
