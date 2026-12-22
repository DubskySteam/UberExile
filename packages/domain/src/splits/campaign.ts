// Where a campaign run starts and which areas end its acts, per game.
import type { GameId } from '../game';

/** One split: the act it ends and the area whose first entry ends it. */
export interface CampaignSplit {
  act: number;
  areaId: string;
}

export interface Campaign {
  /** A new character's first zone: entering it starts a run. */
  startAreaId: string;
  /** In order; the last one ends the run. */
  splits: readonly CampaignSplit[];
}

/**
 * Area ids from `Generating level … area "<id>"`. Act N ends on the first entry into the town of
 * act N+1, the last act on the first entry into the endgame town. PoE1: checked against real 3.30
 * logs; town names repeat (Lioneye's Watch, The Sarn Encampment and Highgate come back in acts 6,
 * 8 and 9), so splits go by id, never by name. PoE2 1.0: acts 1-3 checked against a real log,
 * the act 5 and 6 towns and The Ziggurat Refuge taken from the game data.
 */
const CAMPAIGNS: Record<GameId, Campaign> = {
  poe1: {
    startAreaId: '1_1_1',
    splits: [
      { act: 1, areaId: '1_2_town' },
      { act: 2, areaId: '1_3_town' },
      { act: 3, areaId: '1_4_town' },
      { act: 4, areaId: '1_5_town' },
      { act: 5, areaId: '2_6_town' },
      { act: 6, areaId: '2_7_town' },
      { act: 7, areaId: '2_8_town' },
      { act: 8, areaId: '2_9_town' },
      { act: 9, areaId: '2_10_town' },
      { act: 10, areaId: '2_11_endgame_town' },
    ],
  },
  poe2: {
    startAreaId: 'G1_1',
    splits: [
      { act: 1, areaId: 'G2_town' },
      { act: 2, areaId: 'G3_town' },
      { act: 3, areaId: 'G4_town' },
      { act: 4, areaId: 'G5_town' },
      { act: 5, areaId: 'G6_town' },
      { act: 6, areaId: 'G_Endgame_Town' },
    ],
  },
};

export function campaignFor(game: GameId): Campaign {
  return CAMPAIGNS[game];
}
