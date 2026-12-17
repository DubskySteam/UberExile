import { describe, expect, it } from 'vitest';
import { parseLogEvent } from '../log';
import type { LogEvent } from '../log/types';
import { readFixture } from '../test-utils/fixtures';
import { areaKind } from './areas';
import {
  averageMapMs,
  createSession,
  currentMapRun,
  MAX_RECENT_ZONES,
  mapsPerHour,
  reduceSession,
  type SessionState,
} from './session';

const opts = { game: 'poe1' as const };
const MIN = 60_000;

/** Scenario lines (sim-log format: message only, `[DEBUG] ` prefix) → events. */
function scenarioEvents(name: string): LogEvent[] {
  return readFixture('poe1', 'logs', `scenarios/${name}.txt`)
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('#'))
    .flatMap((l) => {
      const debug = l.startsWith('[DEBUG] ');
      const msg = debug ? l.slice(8) : l;
      const line = `2026/11/22 10:00:00 1 abc [${debug ? 'DEBUG' : 'INFO'} Client 1] ${msg}`;
      const parsed = parseLogEvent(line, 'poe1');
      return parsed ? [parsed.event] : [];
    });
}

function run(events: LogEvent[], o: Parameters<typeof reduceSession>[3] = opts, step = MIN) {
  let s = createSession(0);
  events.forEach((e, i) => {
    s = reduceSession(s, e, (i + 1) * step, o);
  });
  return s;
}

const enter = (area: string): LogEvent => ({ type: 'area.entered', area });
const gen = (areaId: string, seed: number, level = 83): LogEvent => ({
  type: 'area.generated',
  areaId,
  level,
  seed,
});

describe('reduceSession with the zones scenario', () => {
  it('tracks character, zone, deaths and one map run', () => {
    const s = run(scenarioEvents('zones'));
    expect(s.character).toEqual({ name: 'Exile', characterClass: 'Witch', level: 2 });
    expect(s.levelUps).toBe(1);
    expect(s.deaths).toBe(1);
    expect(s.zone?.name).toBe('Your Hideout');
    expect(s.zone?.kind).toBe('hideout');
    expect(s.maps).toHaveLength(1);
    expect(s.maps[0]).toMatchObject({
      name: 'Strand',
      areaId: 'MapWorldsStrand',
      areaLevel: 83,
      seed: 12345,
      activeMs: MIN,
    });
    expect(s.recentZones[0]).toMatchObject({ name: 'Strand', areaLevel: 83, kind: 'map' });
    expect(s.pending).toBeNull();
  });
});

describe('map runs', () => {
  it('resumes the same instance after a portal and starts a new one for a new seed', () => {
    const s = run([
      gen('MapWorldsStrand', 1),
      enter('Strand'),
      gen('HideoutFelled', 1, 1),
      enter('Felled Hideout'),
      gen('MapWorldsStrand', 1),
      enter('Strand'),
      gen('HideoutFelled', 1, 1),
      enter('Felled Hideout'),
      gen('MapWorldsStrand', 2),
      enter('Strand'),
    ]);
    expect(s.maps.map((m) => [m.seed, m.activeMs])).toEqual([
      [1, 4 * MIN],
      [2, 0],
    ]);
    // Events are 1 min apart: run 1 = 2→4 + 6→8 min; run 2 live since 10 min (now = 11).
    expect(averageMapMs(s, 11 * MIN)).toBe(2.5 * MIN);
  });

  it('does not count a map without an area id (no DEBUG line)', () => {
    const s = run([
      enter('Strand'),
      enter('Felled Hideout'),
      enter('Strand'),
      enter('Felled Hideout'),
    ]);
    expect(s.maps).toHaveLength(0); // no area id → name "Strand" is not a known map
    expect(areaKind('poe1', 'Strand', null)).toBe('other');
  });

  it('caps recent zones', () => {
    const s = run(Array.from({ length: MAX_RECENT_ZONES + 5 }, (_, i) => enter(`Zone ${i}`)));
    expect(s.recentZones).toHaveLength(MAX_RECENT_ZONES);
    expect(s.recentZones[0]?.name).toBe(`Zone ${MAX_RECENT_ZONES + 3}`);
  });
});

describe('character lines', () => {
  const lvl = (character: string, level: number): LogEvent => ({
    type: 'character.level-up',
    character,
    characterClass: 'Witch',
    level,
  });
  const died = (character: string): LogEvent => ({ type: 'character.died', character });

  it('adopts the first character and ignores others', () => {
    const s = run([
      died('Someone'),
      lvl('Exile', 5),
      lvl('Friend', 9),
      died('Friend'),
      died('Exile'),
    ]);
    expect(s.character?.name).toBe('Exile');
    expect(s.character?.level).toBe(5);
    expect([s.levelUps, s.deaths]).toEqual([1, 1]);
  });

  it('uses the manual name when set', () => {
    const s: SessionState = run([lvl('Friend', 9), lvl('Exile', 5), died('Exile')], {
      ...opts,
      ownName: 'Exile',
    });
    expect(s.character?.name).toBe('Exile');
    expect([s.levelUps, s.deaths]).toEqual([1, 1]);
  });
});

describe('deaths per map run', () => {
  const died: LogEvent = { type: 'character.died', character: 'Exile' };
  const lvl: LogEvent = {
    type: 'character.level-up',
    character: 'Exile',
    characterClass: 'Witch',
    level: 90,
  };

  it('counts own deaths inside a map towards its run, not deaths in the hideout', () => {
    const s = run([
      lvl,
      gen('MapWorldsStrand', 1),
      enter('Strand'),
      died,
      gen('HideoutFelled', 1, 1),
      enter('Felled Hideout'),
      died,
      gen('MapWorldsStrand', 1),
      enter('Strand'),
      died,
      gen('MapWorldsStrand', 2),
      enter('Strand'),
    ]);
    expect(s.deaths).toBe(3);
    expect(s.maps.map((m) => m.deaths)).toEqual([2, undefined]);
    expect(currentMapRun(s)?.seed).toBe(2);
  });

  it('has no current run outside a map', () => {
    const s = run([gen('MapWorldsStrand', 1), enter('Strand'), enter('Felled Hideout')]);
    expect(currentMapRun(s)).toBeNull();
  });
});

describe('areaKind', () => {
  it('classifies by id, then by name', () => {
    expect(areaKind('poe1', 'Strand', 'MapWorldsStrand')).toBe('map');
    expect(areaKind('poe1', 'Felled Hideout', 'HideoutFelled')).toBe('hideout');
    expect(areaKind('poe1', 'Your Hideout', null)).toBe('hideout');
    expect(areaKind('poe1', "Lioneye's Watch", '1_1_town')).toBe('town');
    expect(areaKind('poe1', 'The Coast', '1_1_2')).toBe('other');
  });
});

describe('reduceSession with real PoE2 lines', () => {
  const poe2 = { game: 'poe2' as const };
  const events = readFixture('poe2', 'logs', 'rec-zones.txt')
    .split('\n')
    .flatMap((l) => parseLogEvent(l, 'poe2')?.event ?? []);

  it('counts one visit per generated area, ignoring world-map and login repeats', () => {
    const s = run(events, poe2);
    expect(s.zone).toMatchObject({
      name: 'Clearfell Encampment',
      areaId: 'G1_town',
      areaLevel: 15,
      kind: 'town',
    });
    expect(s.recentZones.map((z) => [z.name, z.areaId])).toEqual([
      ['The Ardura Caravan', 'G2_town'],
      ['Clearfell Encampment', 'G1_town'],
      ['The Riverbank', 'G1_1'],
    ]);
  });

  it('still takes a repeated name as a new visit after a new generation', () => {
    const s = run(
      [gen('G1_1', 1, 1), enter('The Riverbank'), gen('G1_1', 2, 1), enter('The Riverbank')],
      poe2,
    );
    expect(s.recentZones).toHaveLength(1);
  });

  it('keeps PoE1 behaviour: a repeated name without generation is a new visit', () => {
    const s = run([enter('Highgate'), enter('Highgate')]);
    expect(s.recentZones).toHaveLength(1);
  });
});

describe('mapsPerHour', () => {
  const withMaps = (n: number): SessionState => ({
    ...createSession(0),
    maps: Array.from({ length: n }, (_, i) => ({
      name: 'Strand',
      areaId: 'MapWorldsStrand',
      areaLevel: 83,
      seed: i,
      startedAt: i * MIN,
      activeMs: MIN,
    })),
  });

  it('divides the runs by the session clock time', () => {
    expect(mapsPerHour(withMaps(3), 30 * MIN)).toBe(6);
  });

  it('is null before the first run or at the session start', () => {
    expect(mapsPerHour(withMaps(0), 30 * MIN)).toBeNull();
    expect(mapsPerHour(withMaps(2), 0)).toBeNull();
  });
});
