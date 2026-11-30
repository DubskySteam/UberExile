import type { LogPattern } from '../types';

// ": You have entered Lioneye's Watch." English client only for now.
const AREA_ENTERED_RE = /^: You have entered (.+)\.$/;

export const areaEnteredPattern: LogPattern = {
  id: 'area-entered',
  games: ['poe1', 'poe2'],
  match(message) {
    const area = AREA_ENTERED_RE.exec(message)?.[1];
    return area ? { type: 'area.entered', area } : null;
  },
};

// DEBUG level, no ": " prefix: `Generating level 83 area "MapWorldsAlleyways" with seed 4111618261`
// Checked against real logs.
const AREA_GENERATED_RE = /^Generating level (\d+) area "([^"]+)" with seed (\d+)$/;

export const areaGeneratedPattern: LogPattern = {
  id: 'area-generated',
  games: ['poe1', 'poe2'],
  match(message) {
    const m = AREA_GENERATED_RE.exec(message);
    if (!m) return null;
    const [, level = '', areaId = '', seed = ''] = m;
    return { type: 'area.generated', level: Number(level), areaId, seed: Number(seed) };
  },
};

// ": Name has joined the area." / ": Name has left the area." (character names have no spaces).
const AREA_PLAYER_RE = /^: (\S+) has (joined|left) the area\.$/;

export const areaPlayerPattern: LogPattern = {
  id: 'area-player',
  games: ['poe1', 'poe2'],
  match(message) {
    const m = AREA_PLAYER_RE.exec(message);
    if (!m) return null;
    const [, player = '', verb] = m;
    return { type: verb === 'joined' ? 'area.player-joined' : 'area.player-left', player };
  },
};
