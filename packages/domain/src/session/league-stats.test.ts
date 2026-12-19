import { describe, expect, it } from 'vitest';
import {
  bestDay,
  charactersInRuns,
  deathsPerMap,
  fastestRuns,
  lastLeague,
  leaguesWithData,
  type MapHistory,
  type MapHistoryRun,
  playSessions,
  runsInRange,
  runsPerWeek,
  sanitizeMapHistory,
  spanNumbers,
  upsertRun,
} from './index';

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const MIN = 60_000;

const run = (
  name: string,
  startedAt: number,
  opts: Partial<MapHistoryRun> & { level?: number; char?: string } = {},
): MapHistoryRun => {
  const { level, char, ...rest } = opts;
  return {
    game: 'poe1',
    league: 'Keepers',
    name,
    areaId: null,
    areaLevel: 80,
    startedAt,
    activeMs: 5 * MIN,
    ...(char ? { character: { name: char, characterClass: 'Witch', level: level ?? null } } : {}),
    ...rest,
  };
};

describe('runsInRange', () => {
  const runs = [
    run('Strand', at(13), { char: 'Ann' }),
    run('Tower', at(11)),
    run('Strand', at(14), { league: 'Standard' }),
    run('Tower', at(15), { game: 'poe2' }),
    run('Strand', at(16), { char: 'Bo' }),
  ];
  const range = (f: object) =>
    runsInRange(runs, at(12, 0), at(19, 0), { game: 'poe1', ...f }).map((r) => r.startedAt);

  it('filters by window, game and league', () => {
    expect(range({ league: 'Keepers' })).toEqual([at(13), at(16)]);
    expect(range({})).toEqual([at(13), at(14), at(16)]);
  });
  it('filters by character; runs without one never match', () => {
    expect(range({ character: 'Bo' })).toEqual([at(16)]);
  });
});

describe('run lists', () => {
  const runs = [
    run('Strand', at(13), { activeMs: 4 * MIN, deaths: 1 }),
    run('Tower', at(13, 14), { activeMs: 0 }),
    run('Strand', at(14), { activeMs: 3 * MIN, deaths: 2 }),
    run('Cemetery', at(15), { activeMs: 6 * MIN, deaths: 3 }),
    run('Tower', at(15, 14), { activeMs: 7 * MIN }),
  ];

  it('fastestRuns skips runs without time', () => {
    expect(fastestRuns(runs, 3).map((r) => r.activeMs)).toEqual([3 * MIN, 4 * MIN, 6 * MIN]);
  });
  it('deathsPerMap sums deaths, only maps with deaths, ties by name', () => {
    expect(deathsPerMap(runs)).toEqual([
      { name: 'Cemetery', deaths: 3, runs: 1 },
      { name: 'Strand', deaths: 3, runs: 2 },
    ]);
  });
  it('bestDay is the day with most runs, the earliest on a tie', () => {
    expect(bestDay(runs)).toEqual({ start: at(13, 0), count: 2 });
    expect(bestDay([])).toBeNull();
  });
  it('runsPerWeek has every Monday-to-Sunday week, empty ones included', () => {
    // Dec 2026: Monday 7, 14, 21.
    const weeks = runsPerWeek([...runs, run('Strand', at(22))], at(10), at(23));
    expect(weeks).toEqual([
      { start: at(7, 0), count: 2 },
      { start: at(14, 0), count: 3 },
      { start: at(21, 0), count: 1 },
    ]);
  });
});

describe('leagues and characters', () => {
  const h: MapHistory = {
    runs: [
      run('Strand', at(1), { league: 'Old' }),
      run('Strand', at(10), { league: 'Keepers', char: 'Ann', level: 90 }),
      run('Strand', at(11), { league: 'Keepers', char: 'Ann', level: 92 }),
      run('Strand', at(12), { league: 'Keepers', char: 'Bo', level: 95 }),
      run('Strand', at(9), { league: 'Other', game: 'poe2' }),
    ],
    spans: [
      { game: 'poe1', league: 'Standard', startedAt: at(5), lastEventAt: at(5, 14) },
      { game: 'poe1', league: 'Keepers', startedAt: at(12, 10), lastEventAt: at(12, 13) },
    ],
  };

  it('leaguesWithData lists leagues of the game, most recently played first', () => {
    expect(leaguesWithData(h, 'poe1').map((l) => [l.league, l.runs])).toEqual([
      ['Keepers', 3],
      ['Standard', 0],
      ['Old', 1],
    ]);
  });
  it('lastLeague is the most recent league other than the current one', () => {
    expect(lastLeague(h, 'poe1', 'Keepers')?.league).toBe('Standard');
    expect(lastLeague(h, 'poe2', 'Other')).toBeNull();
  });
  it('charactersInRuns: highest level first, with their best level', () => {
    expect(charactersInRuns(h.runs)).toEqual([
      { name: 'Bo', characterClass: 'Witch', level: 95, runs: 1 },
      { name: 'Ann', characterClass: 'Witch', level: 92, runs: 2 },
    ]);
  });
  it('playSessions and spanNumbers', () => {
    const [latest] = playSessions(h, 'poe1');
    expect(latest?.league).toBe('Keepers');
    if (!latest) throw new Error('fixture');
    const n = spanNumbers(h, latest);
    expect(n.runs.map((r) => r.startedAt)).toEqual([at(12)]);
    expect(n).toMatchObject({ playMs: 3 * 60 * MIN, deaths: 0, levelFrom: 95, levelTo: 95 });
  });
});

describe('stored character', () => {
  it('upsertRun keeps the character from the run start', () => {
    const first = run('Strand', at(1), { char: 'Ann', level: 90 });
    const later = run('Strand', at(1), { char: 'Ann', level: 91, activeMs: 9 * MIN });
    const [r] = upsertRun([first], later);
    expect(r).toMatchObject({ activeMs: 9 * MIN, character: { level: 90 } });
  });
  it('sanitize keeps runs without a character and drops a broken one', () => {
    const ok = run('Strand', 1);
    const withChar = run('Strand', 2, { char: 'Ann', level: 3 });
    const broken = { ...run('Strand', 3), character: { name: 5 } };
    expect(sanitizeMapHistory({ runs: [ok, withChar, broken], spans: [] }).runs).toEqual([
      ok,
      withChar,
    ]);
  });
});
