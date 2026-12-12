import type { GameId } from '@uberexile/domain';
import { MAP_MOD_SETS, MAP_QUANTITY_FILTER, type MapModSet } from '@uberexile/domain/regex';
import type { MapsState } from './settings';

// Which map mod sets the Maps tab offers per game, and how it names them.

export const MAP_SET_LABEL: Record<MapModSet, string> = {
  map: 'Tier 1-16',
  uber: 'Tier 17',
  waystone: 'Waystones',
  tablet: 'Tablets',
};

/**
 * The Maps draft as this game shows it. One draft is kept for both games: a set from the
 * other game starts over on this game's first set with nothing selected, and a game without
 * a quantity filter drops the minimum quantity.
 */
export function mapsStateFor(state: MapsState, game: GameId): MapsState {
  const sets = MAP_MOD_SETS[game];
  const minQuantity = MAP_QUANTITY_FILTER[game] ? state.minQuantity : 0;
  if (!sets.includes(state.set)) {
    return { ...state, set: sets[0] ?? state.set, minQuantity, avoid: [], want: [] };
  }
  return minQuantity === state.minQuantity ? state : { ...state, minQuantity };
}
