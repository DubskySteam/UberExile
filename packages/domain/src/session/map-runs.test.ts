import { describe, expect, it } from 'vitest';
import type { LogEvent } from '../log/types';
import {
  changedMapRuns,
  type MapHistory,
  type MapHistoryRun,
  mapStats,
  mapsPerDay,
  type PlaySpan,
  pruneHistory,
  SPAN_GAP_MS,
  sanitizeMapHistory,
  touchSpan,
  upsertRun,
} from './map-runs';
import { createSession, reduceSession, type SessionState } from './session';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const all = { game: 'poe1' as const };

const run = (startedAt: number, activeMs = 5 * MIN, league = 'Settlers'): MapHistoryRun => ({
  game: 'poe1',
  league,
  name: 'Strand',
  areaId: 'MapWorldsStrand',
  areaLevel: 83,
  startedAt,
  activeMs,
});
const span = (startedAt: number, lastEventAt: number, league = 'Settlers'): PlaySpan => ({
  game: 'poe1',
  league,
  startedAt,
  lastEventAt,
});

describe('upsertRun', () => {
  it('updates a run with the same game + startedAt and keeps its league', () => {
    const runs = upsertRun([run(10, 0)], { ...run(10, 7 * MIN), league: 'Standard' });
    expect(runs).toEqual([run(10, 7 * MIN)]);
  });
  it('inserts new runs in start order; other games do not collide', () => {
    const runs = upsertRun([run(30)], run(10));
    expect(runs.map((r) => r.startedAt)).toEqual([10, 30]);
    expect(upsertRun(runs, { ...run(10), game: 'poe2' })).toHaveLength(3);
  });
});

describe('touchSpan', () => {
  it('extends the newest span within the gap, else starts a new one', () => {
    let spans = touchSpan([], 'poe1', 'Settlers', 0);
    spans = touchSpan(spans, 'poe1', 'Settlers', 10 * MIN);
    expect(spans).toEqual([span(0, 10 * MIN)]);
    spans = touchSpan(spans, 'poe1', 'Settlers', 10 * MIN + SPAN_GAP_MS + 1);
    expect(spans).toHaveLength(2);
  });
  it('starts a new span when the league changes', () => {
    const spans = touchSpan([span(0, MIN)], 'poe1', 'Standard', 2 * MIN);
    expect(spans.map((s) => s.league)).toEqual(['Settlers', 'Standard']);
  });
  it('tracks games separately', () => {
    let spans = touchSpan([span(0, MIN)], 'poe2', 'Dawn', 2 * MIN);
    spans = touchSpan(spans, 'poe1', 'Settlers', 3 * MIN);
    expect(spans).toEqual([span(0, 3 * MIN), { ...span(2 * MIN, 2 * MIN, 'Dawn'), game: 'poe2' }]);
  });
});

describe('pruneHistory', () => {
  it('drops runs and spans older than a year', () => {
    const now = 400 * DAY;
    const h = pruneHistory({ runs: [run(DAY), run(100 * DAY)], spans: [span(0, DAY)] }, now);
    expect(h).toEqual({ runs: [run(100 * DAY)], spans: [] });
  });
});

describe('mapStats', () => {
  const h: MapHistory = {
    runs: [run(1 * HOUR, 4 * MIN), run(2 * HOUR, 6 * MIN), run(3 * HOUR, 8 * MIN, 'Standard')],
    spans: [span(0, 2.5 * HOUR), span(2.75 * HOUR, 3.25 * HOUR, 'Standard')],
  };

  it('is empty without data', () => {
    expect(mapStats({ runs: [], spans: [] }, 0, DAY, all)).toEqual({
      count: 0,
      avgMs: null,
      mapsPerHour: null,
    });
  });
  it('uses summed span clock time, not the window length', () => {
    expect(mapStats(h, 0, DAY, all)).toEqual({ count: 3, avgMs: 6 * MIN, mapsPerHour: 1 });
  });
  it('filters by league', () => {
    const s = mapStats(h, 0, DAY, { game: 'poe1', league: 'Settlers' });
    expect(s).toEqual({ count: 2, avgMs: 5 * MIN, mapsPerHour: 2 / 2.5 });
  });
  it('window is [from, to): runs by start, spans clipped', () => {
    // Run at 1 h included at `from`, run at 2 h excluded at `to`; span clipped to 1 h.
    expect(mapStats(h, HOUR, 2 * HOUR, all)).toEqual({ count: 1, avgMs: 4 * MIN, mapsPerHour: 1 });
  });
  it('average skips runs not left yet (0 ms)', () => {
    const live = { ...h, runs: [...h.runs, run(4 * HOUR, 0)] };
    expect(mapStats(live, 0, DAY, all)).toMatchObject({ count: 4, avgMs: 6 * MIN });
  });
  it('filters by game', () => {
    expect(mapStats(h, 0, DAY, { game: 'poe2' }).count).toBe(0);
  });
});

describe('changedMapRuns + upsertRun: portal re-entry is one run', () => {
  const opts = { game: 'poe1' as const };
  const gen: LogEvent = { type: 'area.generated', areaId: 'MapWorldsStrand', level: 83, seed: 7 };
  const events: LogEvent[] = [
    { type: 'area.entered', area: 'Hideout' },
    gen,
    { type: 'area.entered', area: 'Strand' },
    { type: 'area.entered', area: 'Hideout' },
    gen,
    { type: 'area.entered', area: 'Strand' },
    { type: 'area.entered', area: 'Hideout' },
  ];

  it('records the run at start and updates it on every exit', () => {
    let s: SessionState = createSession(0);
    let runs: MapHistoryRun[] = [];
    let changes = 0;
    events.forEach((e, i) => {
      const next = reduceSession(s, e, (i + 1) * MIN, opts);
      for (const m of changedMapRuns(s, next)) {
        changes++;
        runs = upsertRun(runs, { ...m, game: 'poe1', league: 'Settlers' });
      }
      s = next;
    });
    expect(changes).toBe(3); // start, first exit, second exit
    expect(runs).toHaveLength(1);
    expect(runs[0]?.activeMs).toBe(2 * MIN); // two 1-min visits
    expect(mapStats({ runs, spans: [span(0, HOUR)] }, 0, DAY, all).count).toBe(1);
  });
  it('reports a death inside the running map as a change', () => {
    const own = { ...opts, ownName: 'Exile' };
    const inside = [gen, { type: 'area.entered', area: 'Strand' } as LogEvent].reduce(
      (st, e, i) => reduceSession(st, e, i + 1, own),
      createSession(0),
    );
    const died = reduceSession(inside, { type: 'character.died', character: 'Exile' }, 5, own);
    expect(changedMapRuns(inside, died).map((m) => m.deaths)).toEqual([1]);
  });
  it('a reset yields no changes', () => {
    const a = reduceSession(createSession(0), { type: 'area.entered', area: 'Strand' }, 1, opts);
    expect(changedMapRuns(a, createSession(5))).toEqual([]);
  });
});

describe('sanitizeMapHistory', () => {
  it('keeps valid entries and drops malformed ones', () => {
    const raw = {
      runs: [run(1), { ...run(2), game: 'poe3' }, null],
      spans: [span(0, 1), {}, span(0, Number.NaN)],
    };
    expect(sanitizeMapHistory(raw)).toEqual({ runs: [run(1)], spans: [span(0, 1)] });
    expect(sanitizeMapHistory(undefined)).toEqual({ runs: [], spans: [] });
  });
  it('keeps runs with a death count and drops a malformed one', () => {
    const raw = {
      runs: [
        { ...run(1), deaths: 2 },
        { ...run(2), deaths: 'x' },
      ],
      spans: [],
    };
    expect(sanitizeMapHistory(raw).runs).toEqual([{ ...run(1), deaths: 2 }]);
  });
});

describe('mapsPerDay', () => {
  const at = (d: number, h: number) => new Date(2026, 10, d, h).getTime();
  it('buckets by local day, oldest first, today last', () => {
    const runs = [run(at(20, 23)), run(at(26, 0)), run(at(26, 9)), run(at(19, 12))];
    const days = mapsPerDay(runs, all, at(26, 15));
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 2]); // 19th is outside
    expect(days[0]?.dayStart).toBe(new Date(2026, 10, 20).getTime());
  });
  it('filters by league', () => {
    const runs = [run(at(26, 1)), run(at(26, 2), 1, 'Standard')];
    const days = mapsPerDay(runs, { game: 'poe1', league: 'Standard' }, at(26, 3), 1);
    expect(days).toEqual([{ dayStart: new Date(2026, 10, 26).getTime(), count: 1 }]);
  });
});
