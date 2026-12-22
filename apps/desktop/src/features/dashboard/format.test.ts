import type { ZoneVisit } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { formatDelta, formatRate, visibleZones } from './format';

describe('formatDelta', () => {
  it('signs the clock difference with a true minus', () => {
    expect(formatDelta(15_000)).toBe('+0:15');
    expect(formatDelta(-78_000)).toBe('−1:18');
    expect(formatDelta(400)).toBe('0:00');
  });
});

describe('visibleZones', () => {
  const visit = (name: string, kind: ZoneVisit['kind']): ZoneVisit => ({
    name,
    kind,
    areaId: null,
    areaLevel: null,
    enteredAt: 0,
    leftAt: 0,
  });
  const zones = [
    visit('Strand', 'map'),
    visit('Celestial Hideout', 'hideout'),
    visit("Lioneye's Watch", 'town'),
    visit('Mud Flats', 'other'),
  ];
  const names = (zs: ZoneVisit[]) => zs.map((z) => z.name);

  it('keeps everything when nothing is hidden', () => {
    expect(names(visibleZones(zones, { hideouts: false, towns: false }))).toHaveLength(4);
  });

  it('drops hideouts and/or towns', () => {
    expect(names(visibleZones(zones, { hideouts: true, towns: false }))).toEqual([
      'Strand',
      "Lioneye's Watch",
      'Mud Flats',
    ]);
    expect(names(visibleZones(zones, { hideouts: true, towns: true }))).toEqual([
      'Strand',
      'Mud Flats',
    ]);
  });

  it('applies the limit after filtering', () => {
    expect(names(visibleZones(zones, { hideouts: true, towns: true }, 1))).toEqual(['Strand']);
  });
});

describe('formatRate', () => {
  it('formats rates', () => {
    expect(formatRate(null)).toBe('–');
    expect(formatRate(2.345)).toBe('2.3');
    expect(formatRate(12.6)).toBe('13');
  });
});
