import { describe, expect, it } from 'vitest';
import { dropRunLeagues, keptLeagues, mergeLeagueCounts, runLeagues } from './league-data';
import type { MapHistory, MapHistoryRun } from './map-runs';

const run = (league: string, startedAt: number, game: 'poe1' | 'poe2' = 'poe1'): MapHistoryRun => ({
  game,
  league,
  name: 'Strand',
  areaId: null,
  areaLevel: 81,
  startedAt,
  activeMs: 1,
});

const history: MapHistory = {
  runs: [
    run('Old', 100),
    run('Old', 200),
    run('Last', 500),
    run('Now', 900),
    run('Old', 300, 'poe2'),
  ],
  spans: [
    { game: 'poe1', league: 'Ancient', startedAt: 10, lastEventAt: 20 },
    { game: 'poe1', league: 'Now', startedAt: 800, lastEventAt: 950 },
  ],
};

describe('league data', () => {
  it('counts runs per league of one game, most recent first', () => {
    expect(runLeagues(history, 'poe1')).toEqual([
      { league: 'Now', count: 1, lastAt: 950 },
      { league: 'Last', count: 1, lastAt: 500 },
      { league: 'Old', count: 2, lastAt: 200 },
      { league: 'Ancient', count: 0, lastAt: 20 },
    ]);
  });

  it('keeps the selected league and the last other one played', () => {
    expect(keptLeagues('Now', runLeagues(history, 'poe1'))).toEqual(['Now', 'Last']);
    // The selected league may have no data yet: the most recent played league stays.
    expect(keptLeagues('Brand new', runLeagues(history, 'poe1'))).toEqual(['Brand new', 'Now']);
    expect(keptLeagues('Now', [{ league: '', lastAt: 999 }])).toEqual(['Now']);
  });

  it('drops runs and play sessions of the given leagues in one game only', () => {
    const left = dropRunLeagues(history, 'poe1', ['Old', 'Ancient']);
    expect(left.runs.map((r) => `${r.game}:${r.league}`)).toEqual([
      'poe1:Last',
      'poe1:Now',
      'poe2:Old',
    ]);
    expect(left.spans.map((s) => s.league)).toEqual(['Now']);
  });

  it('merges counts of several kinds per league', () => {
    expect(
      mergeLeagueCounts({
        runs: [{ league: 'A', count: 3, lastAt: 10 }],
        trades: [
          { league: 'A', count: 2, lastAt: 40 },
          { league: '', count: 1, lastAt: 5 },
        ],
      }),
    ).toEqual([
      { league: 'A', lastAt: 40, counts: { runs: 3, trades: 2 } },
      { league: '', lastAt: 5, counts: { trades: 1 } },
    ]);
  });
});
