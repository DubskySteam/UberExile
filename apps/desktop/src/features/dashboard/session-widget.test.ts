import type { SessionState } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WIDGET_STATS,
  orderStats,
  SESSION_STATS,
  statLabel,
  widgetView,
} from './session-widget';

const MIN = 60_000;

const session: SessionState = {
  startedAt: 0,
  character: { name: 'Syn', characterClass: 'Witch', level: 90 },
  zone: {
    name: 'Strand',
    areaId: 'MapWorldsStrand',
    areaLevel: 83,
    kind: 'map',
    enteredAt: 25 * MIN,
    leftAt: null,
  },
  recentZones: [],
  deaths: 1,
  levelUps: 0,
  maps: [
    {
      name: 'Dunes',
      areaId: 'MapWorldsDunes',
      areaLevel: 83,
      seed: 1,
      startedAt: 0,
      activeMs: 6 * MIN,
    },
    {
      name: 'Strand',
      areaId: 'MapWorldsStrand',
      areaLevel: 83,
      seed: 2,
      startedAt: 25 * MIN,
      activeMs: 0,
    },
  ],
  pending: null,
};

const view = (stats: readonly string[], game: 'poe1' | 'poe2' = 'poe1') =>
  widgetView({ session, level: 90, stats: orderStats(stats), game }, 30 * MIN);

describe('orderStats', () => {
  it('keeps the fixed order, drops unknown ids and duplicates', () => {
    expect(orderStats(['zone', 'deaths', 'from-a-newer-version', 'level', 'deaths'])).toEqual([
      'level',
      'deaths',
      'zone',
    ]);
  });

  it('defaults to the zone line plus level, deaths, level-ups and maps per hour', () => {
    expect(orderStats(DEFAULT_WIDGET_STATS)).toEqual([
      'level',
      'deaths',
      'level-ups',
      'maps-per-hour',
      'zone',
    ]);
  });
});

describe('statLabel', () => {
  it('says waystones in Path of Exile 2', () => {
    expect(statLabel('maps-per-hour', 'poe1')).toBe('Maps per hour');
    expect(statLabel('maps-per-hour', 'poe2')).toBe('Waystones per hour');
    expect(statLabel('average', 'poe2')).toBe('Average waystone time');
  });

  it('has a label for every stat', () => {
    for (const id of SESSION_STATS) expect(statLabel(id, 'poe1')).not.toBe('');
  });
});

describe('widgetView', () => {
  it('splits the zone line and session time from the other stats', () => {
    const v = view(SESSION_STATS);
    expect(v.zone).toEqual({ name: 'Strand', areaLevel: 83, time: '5m 0s' });
    expect(v.sessionTime?.value).toBe('30m 0s');
    expect(v.cells.map((c) => [c.id, c.value])).toEqual([
      ['level', '90'],
      ['deaths', '1'],
      ['level-ups', '0'],
      ['maps', '2'],
      ['maps-per-hour', '4.0'],
      ['average', '5m 30s'],
    ]);
  });

  it('marks deaths and level-ups only when there are any', () => {
    const tones = Object.fromEntries(view(SESSION_STATS).cells.map((c) => [c.id, c.tone]));
    expect(tones.deaths).toBe('danger');
    expect(tones['level-ups']).toBeNull();
  });

  it('uses PoE 2 wording in the cells', () => {
    const [cell] = view(['maps-per-hour'], 'poe2').cells;
    expect(cell).toMatchObject({ label: 'Waystones / hour', after: 'waystones/h' });
  });

  it('leaves out what was not picked, and waits for the first zone', () => {
    const v = widgetView({ session: null, level: null, stats: ['zone', 'level'], game: 'poe1' }, 0);
    expect(v.zone).toBe('waiting');
    expect(v.sessionTime).toBeNull();
    expect(v.cells.map((c) => [c.id, c.value])).toEqual([['level', '–']]);
    expect(view(['deaths']).zone).toBeNull();
  });
});
