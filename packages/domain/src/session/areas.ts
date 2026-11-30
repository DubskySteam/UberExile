// Area classification for the session tracker.
// ("Area kinds"). Names are EN-client display names; ids come from `area.generated`.
import type { GameId } from '../game';

export type AreaKind = 'town' | 'hideout' | 'map' | 'other';

/** Town display names (English client). The PoE1 list is probably complete; the PoE2 list is unconfirmed. */
const TOWNS: Record<GameId, readonly string[]> = {
  poe1: [
    "Lioneye's Watch",
    'The Forest Encampment',
    'The Sarn Encampment',
    'Highgate',
    "Overseer's Tower",
    'The Bridge Encampment',
    'Oriath Docks',
    'Karui Shores',
    'Oriath',
    'Kingsmarch',
    'The Rogue Harbour',
  ],
  poe2: ['Clearfell Encampment', 'The Ardura Caravan', 'Ziggurat Encampment'],
};

/** Internal area id prefixes (from `area.generated`). `MapWorlds*` is confirmed for PoE1. */
const ID_PREFIX: Record<GameId, { map: readonly string[]; hideout: readonly string[] }> = {
  poe1: { map: ['MapWorlds'], hideout: ['Hideout'] },
  poe2: { map: ['Map'], hideout: ['Hideout'] },
};

/** Classifies an entered area by internal id (preferred) or display name. */
export function areaKind(game: GameId, name: string, areaId: string | null): AreaKind {
  const prefix = ID_PREFIX[game];
  if (areaId) {
    if (prefix.hideout.some((p) => areaId.startsWith(p))) return 'hideout';
    if (prefix.map.some((p) => areaId.startsWith(p))) return 'map';
  }
  if (/\bHideout$/.test(name)) return 'hideout';
  if (TOWNS[game].includes(name)) return 'town';
  return 'other';
}
