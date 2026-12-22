import type { LogEvent } from '@uberexile/domain/log';
import {
  createSession,
  type MapHistory,
  type MapHistoryRun,
  reduceSession,
  type SessionState,
} from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { runLog } from './run-log';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const opts = { game: 'poe1' as const, ownName: 'Exile' };
const gen = (seed: number): LogEvent => ({
  type: 'area.generated',
  areaId: 'MapWorldsStrand',
  level: 83,
  seed,
});
const enter = (area: string): LogEvent => ({ type: 'area.entered', area });
const died: LogEvent = { type: 'character.died', character: 'Exile' };

/** Events 1 min apart from t=0: run 1 (3 min, 1 death), run 2 (1 min), run 3 live since 7 min. */
function session(): SessionState {
  const events = [
    gen(1),
    enter('Strand'),
    died,
    enter('Hideout'),
    gen(2),
    enter('Strand'),
    enter('Hideout'),
    gen(3),
    enter('Strand'),
  ];
  return events.reduce((s, e, i) => reduceSession(s, e, (i + 1) * MIN, opts), createSession(0));
}

const scope = { game: 'poe1' as const, league: 'Settlers', weekFrom: 0 };
const empty: MapHistory = { runs: [], spans: [] };

describe('runLog', () => {
  it('lists the session newest first with the live run and the fastest finished run', () => {
    const log = runLog(session(), empty, { ...scope, period: 'session' }, 10 * MIN);
    expect(log.rows.map((r) => [r.index, r.ms / MIN, r.running, r.fastest, r.deaths])).toEqual([
      [3, 1, true, false, 0],
      [2, 1, false, true, 0],
      [1, 2, false, false, 1],
    ]);
    expect(log.maxMs).toBe(2 * MIN);
    expect(log.mostRun).toEqual([{ name: 'Strand', count: 3, avgMs: 1.5 * MIN }]);
  });

  it('sets each finished run against its map average and gives the live map its pace', () => {
    const log = runLog(session(), empty, { ...scope, period: 'session' }, 10 * MIN);
    expect(log.rows.map((r) => r.vsAvgMs)).toEqual([null, -0.5 * MIN, 0.5 * MIN]);
    expect(log.fastest).toEqual({ name: 'Strand', ms: MIN });
    expect(log.slowest).toEqual({ name: 'Strand', ms: 2 * MIN });
    expect(log.live).toEqual({
      name: 'Strand',
      ms: MIN,
      pace: { bestMs: MIN, avgMs: 1.5 * MIN, count: 2 },
    });
  });

  it('has no picks, pace or live run before a map is finished', () => {
    const log = runLog(createSession(0), empty, { ...scope, period: 'session' }, MIN);
    expect([log.fastest, log.slowest, log.live]).toEqual([null, null, null]);
  });

  it('filters stored runs by week or league', () => {
    const r = (startedAt: number, league: string): MapHistoryRun => ({
      game: 'poe1',
      league,
      name: 'Dunes',
      areaId: null,
      areaLevel: 80,
      startedAt,
      activeMs: MIN,
    });
    const history: MapHistory = {
      runs: [r(10 * DAY, 'Standard'), r(18 * DAY, 'Settlers'), r(19 * DAY, 'Settlers')],
      spans: [],
    };
    const now = 20 * DAY;
    const week = runLog(
      createSession(now),
      history,
      { ...scope, period: 'week', weekFrom: 14 * DAY },
      now,
    );
    expect(week.total).toBe(2);
    const league = runLog(
      createSession(now),
      history,
      { ...scope, period: 'league', league: 'Standard' },
      now,
    );
    expect(league.rows.map((x) => x.startedAt)).toEqual([10 * DAY]);
  });
});
