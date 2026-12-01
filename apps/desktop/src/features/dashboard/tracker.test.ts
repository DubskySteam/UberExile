import type { LogEvent } from '@uberexile/domain/log';
import {
  createSession,
  type MapHistory,
  type MapHistoryRun,
  reduceSession,
} from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { formatRate, pickColumn, trackerData } from './tracker';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = new Date(2026, 10, 26, 18).getTime();

const run = (startedAt: number, activeMs: number, league = 'Settlers'): MapHistoryRun => ({
  game: 'poe1',
  league,
  name: 'Strand',
  areaId: 'MapWorldsStrand',
  areaLevel: 83,
  startedAt,
  activeMs,
});

/** Synthetic history: 2 runs today (2 h played), 1 run 3 days ago (1 h), 1 Standard run 10 days ago. */
const history: MapHistory = {
  runs: [
    run(NOW - 10 * DAY, 10 * MIN, 'Standard'),
    run(NOW - 3 * DAY, 6 * MIN),
    run(NOW - 2 * HOUR, 4 * MIN),
    run(NOW - HOUR, 8 * MIN),
  ],
  spans: [
    {
      game: 'poe1',
      league: 'Standard',
      startedAt: NOW - 10 * DAY,
      lastEventAt: NOW - 10 * DAY + HOUR,
    },
    {
      game: 'poe1',
      league: 'Settlers',
      startedAt: NOW - 3 * DAY,
      lastEventAt: NOW - 3 * DAY + HOUR,
    },
    { game: 'poe1', league: 'Settlers', startedAt: NOW - 2 * HOUR, lastEventAt: NOW },
  ],
};

describe('trackerData', () => {
  it('computes session, 7-day and league columns from a synthetic history', () => {
    const opts = { game: 'poe1' as const };
    const events: [LogEvent, number][] = [
      [{ type: 'area.generated', areaId: 'MapWorldsStrand', level: 83, seed: 1 }, NOW - 30 * MIN],
      [{ type: 'area.entered', area: 'Strand' }, NOW - 30 * MIN],
      [{ type: 'area.entered', area: 'Hideout' }, NOW - 20 * MIN],
    ];
    let session = createSession(NOW - HOUR);
    for (const [e, t] of events) session = reduceSession(session, e, t, opts);

    const d = trackerData(session, history, 'poe1', 'Settlers', NOW);
    expect(d.columns.map((c) => c.label)).toEqual(['This session', 'Last 7 days', 'This league']);
    expect(d.columns[0]?.stats).toEqual({ count: 1, avgMs: 10 * MIN, mapsPerHour: 1 });
    // 3 runs in 3 h of play (the Standard run is 10 days old).
    expect(d.columns[1]?.stats).toEqual({ count: 3, avgMs: 6 * MIN, mapsPerHour: 1 });
    expect(d.columns[2]?.stats).toEqual({ count: 3, avgMs: 6 * MIN, mapsPerHour: 1 });
    expect(d.perDay.map((x) => x.count)).toEqual([0, 0, 0, 1, 0, 0, 2]);
    // Column = bar total (same calendar window).
    expect(d.perDay.reduce((n, x) => n + x.count, 0)).toBe(d.columns[1]?.stats.count);
  });

  it('league column ignores other leagues; empty session has no rate', () => {
    const d = trackerData(createSession(NOW), history, 'poe1', 'Standard', NOW);
    expect(d.columns[0]?.stats).toEqual({ count: 0, avgMs: null, mapsPerHour: null });
    expect(d.columns[2]?.stats).toEqual({ count: 1, avgMs: 10 * MIN, mapsPerHour: 1 });
  });
});

describe('pickColumn', () => {
  it('picks the chosen period', () => {
    const d = trackerData(createSession(NOW), history, 'poe1', 'Standard', NOW);
    expect(pickColumn(d, 'session').label).toBe('This session');
    expect(pickColumn(d, 'week').label).toBe('Last 7 days');
    expect(pickColumn(d, 'league')).toBe(d.columns[2]);
  });

  it('falls back to the session column', () => {
    const d = trackerData(createSession(NOW), history, 'poe1', 'Standard', NOW);
    const partial = { ...d, columns: d.columns.filter((c) => c.id !== 'week') };
    expect(pickColumn(partial, 'week').id).toBe('session');
  });
});

describe('formatRate', () => {
  it('formats rates', () => {
    expect(formatRate(null)).toBe('–');
    expect(formatRate(2.345)).toBe('2.3');
    expect(formatRate(12.6)).toBe('13');
  });
});
