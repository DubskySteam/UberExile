import type { LogPattern } from '../types';

// ": You have entered Lioneye's Watch." English client only for now. PoE2 never writes this line.
const AREA_ENTERED_RE = /^: You have entered (.+)\.$/;

export const areaEnteredPattern: LogPattern = {
  id: 'area-entered',
  games: ['poe1'],
  match(message) {
    const area = AREA_ENTERED_RE.exec(message)?.[1];
    return area ? { type: 'area.entered', area } : null;
  },
};

// PoE2 names the zone in a scene line instead: `[SCENE] Set Source [Clearfell Encampment]` (INFO),
// checked against real logs. `(null)` and `(unknown)` are loading and login states, `Act 2` is the
// world map being opened; none of them is a zone. Closing the world map repeats the current zone
// name, which the session tracker ignores because no `Generating level` line came before it.
const SCENE_SOURCE_RE = /^\[SCENE\] Set Source \[(.+)\]\s*$/;
const NOT_A_ZONE_RE = /^(?:\(null\)|\(unknown\)|Act \d+)$/;

export const areaScenePattern: LogPattern = {
  id: 'area-scene',
  games: ['poe2'],
  match(message) {
    const area = SCENE_SOURCE_RE.exec(message)?.[1];
    return area && !NOT_A_ZONE_RE.test(area) ? { type: 'area.entered', area } : null;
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
