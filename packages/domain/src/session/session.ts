// Play-session tracker: a pure reducer over log events.
import type { GameId } from '../game';
import type { LogEvent } from '../log/types';
import { type AreaKind, areaKind } from './areas';

export interface SessionCharacter {
  name: string;
  characterClass: string | null;
  level: number | null;
}

export interface ZoneVisit {
  name: string;
  areaId: string | null;
  areaLevel: number | null;
  kind: AreaKind;
  enteredAt: number;
  /** null while still inside. */
  leftAt: number | null;
}

export interface MapRun {
  name: string;
  areaId: string | null;
  areaLevel: number | null;
  /** Same id + seed = same instance (re-entering through a portal resumes the run). */
  seed: number | null;
  startedAt: number;
  /** Time spent inside, excluding the current visit if inside right now. */
  activeMs: number;
  /** Own deaths inside this run; absent = none (or recorded before deaths were counted). */
  deaths?: number;
}

export interface SessionState {
  startedAt: number;
  character: SessionCharacter | null;
  zone: ZoneVisit | null;
  /** Finished visits, newest first. */
  recentZones: ZoneVisit[];
  deaths: number;
  levelUps: number;
  /** Oldest first. */
  maps: MapRun[];
  /** From `area.generated`, consumed by the next `area.entered`. */
  pending: { areaId: string; level: number; seed: number } | null;
}

/**
 * PoE2 logs the current zone's name again when the world map closes. Only a name that follows a
 * new `area.generated` is a new visit there.
 */
const REPEATS_ZONE_ON_MAP_CLOSE: Readonly<Record<GameId, boolean>> = { poe1: false, poe2: true };

/** Kept so the page can still list ~10 after hiding hideouts and towns. */
export const MAX_RECENT_ZONES = 30;
export const MAX_MAP_RUNS = 200;

export interface SessionOptions {
  game: GameId;
  /** Manual character name (setting); when set, other characters' lines are ignored. */
  ownName?: string;
}

export function createSession(now: number): SessionState {
  return {
    startedAt: now,
    character: null,
    zone: null,
    recentZones: [],
    deaths: 0,
    levelUps: 0,
    maps: [],
    pending: null,
  };
}

/** Whose lines count: the manual name, else the character seen first. */
function isOwn(s: SessionState, name: string, opts: SessionOptions): boolean {
  const own = opts.ownName?.trim() || s.character?.name;
  return own === undefined || own === name;
}

export function reduceSession(
  s: SessionState,
  event: LogEvent,
  now: number,
  opts: SessionOptions,
): SessionState {
  switch (event.type) {
    case 'area.generated':
      return { ...s, pending: { areaId: event.areaId, level: event.level, seed: event.seed } };
    case 'area.entered':
      if (REPEATS_ZONE_ON_MAP_CLOSE[opts.game] && !s.pending && s.zone?.name === event.area)
        return s;
      return enterArea(s, event.area, now, opts.game);
    case 'character.level-up': {
      if (!isOwn(s, event.character, opts)) return s;
      const character = {
        name: event.character,
        characterClass: event.characterClass,
        level: event.level,
      };
      return { ...s, character, levelUps: s.levelUps + 1 };
    }
    case 'character.died': {
      if (!isOwn(s, event.character, opts)) return s;
      const known = s.character ?? opts.ownName?.trim();
      // Without any known name we can't tell whose death it is.
      if (!known) return s;
      return { ...s, deaths: s.deaths + 1, maps: countMapDeath(s) };
    }
    default:
      return s;
  }
}

/** A death inside a map counts towards its run (the newest one). */
function countMapDeath(s: SessionState): MapRun[] {
  const last = s.maps[s.maps.length - 1];
  if (s.zone?.kind !== 'map' || last === undefined) return s.maps;
  return [...s.maps.slice(0, -1), { ...last, deaths: (last.deaths ?? 0) + 1 }];
}

function enterArea(s: SessionState, name: string, now: number, game: GameId): SessionState {
  const p = s.pending;
  const areaId = p?.areaId ?? null;
  const zone: ZoneVisit = {
    name,
    areaId,
    areaLevel: p?.level ?? null,
    kind: areaKind(game, name, areaId),
    enteredAt: now,
    leftAt: null,
  };
  let maps = s.maps;
  const left = s.zone;
  // Close the visit we are leaving; time inside a map counts towards its run.
  if (left?.kind === 'map' && maps.length > 0) {
    const last = maps[maps.length - 1] as MapRun;
    maps = [...maps.slice(0, -1), { ...last, activeMs: last.activeMs + (now - left.enteredAt) }];
  }
  if (zone.kind === 'map') {
    const last = maps[maps.length - 1];
    const seed = p?.seed ?? null;
    const resumes =
      last !== undefined &&
      last.name === name &&
      last.areaId === areaId &&
      last.seed === seed &&
      (seed !== null || left?.kind !== 'map');
    if (!resumes) {
      const run: MapRun = {
        name,
        areaId,
        areaLevel: zone.areaLevel,
        seed,
        startedAt: now,
        activeMs: 0,
      };
      maps = [...maps, run].slice(-MAX_MAP_RUNS);
    }
  }
  const recentZones = left
    ? [{ ...left, leftAt: now }, ...s.recentZones].slice(0, MAX_RECENT_ZONES)
    : s.recentZones;
  return { ...s, zone, recentZones, maps, pending: null };
}

/** Mean time per finished-or-current map run in ms (current visit included up to `now`). */
export function averageMapMs(s: SessionState, now: number): number | null {
  if (s.maps.length === 0) return null;
  const inside = s.zone?.kind === 'map' ? now - s.zone.enteredAt : 0;
  const total = s.maps.reduce((sum, m) => sum + m.activeMs, 0) + inside;
  return total / s.maps.length;
}

const HOUR_MS = 60 * 60 * 1000;

/** Map runs per hour of session clock time (stash and hideout time count), or null before the first run. */
export function mapsPerHour(s: SessionState, now: number): number | null {
  const ms = now - s.startedAt;
  return ms > 0 && s.maps.length > 0 ? s.maps.length / (ms / HOUR_MS) : null;
}

/** The run the player is inside right now, or null. */
export function currentMapRun(s: SessionState): MapRun | null {
  return s.zone?.kind === 'map' ? (s.maps[s.maps.length - 1] ?? null) : null;
}
