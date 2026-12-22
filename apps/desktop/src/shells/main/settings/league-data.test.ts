import { describe, expect, it } from 'vitest';
import { deleteSummary, leagueName, leagueRows } from './league-data';

describe('league rows', () => {
  const merged = [
    { league: 'Now', lastAt: 30, counts: { runs: 4, trades: 1 } },
    { league: 'Old', lastAt: 10, counts: { trades: 1204, splits: 2 } },
    { league: '', lastAt: 5, counts: { runs: 2 } },
  ];

  it('labels counts and names the unknown league', () => {
    const rows = leagueRows(merged, 'Now');
    expect(rows.map((r) => [leagueName(r.league), r.runsLabel, r.tradesLabel])).toEqual([
      ['Now', '4 runs', '1 trade'],
      ['Old', '0 runs', '1,204 trades'],
      ['Unknown league', '2 runs', '0 trades'],
    ]);
  });

  it('counts campaign runs only where there are some', () => {
    expect(leagueRows(merged, 'Now').map((r) => r.campaignLabel)).toEqual([
      '',
      '2 campaign runs',
      '',
    ]);
  });

  it('lists the selected league even before it has data', () => {
    expect(leagueRows(merged, 'Fresh')[0]).toMatchObject({ league: 'Fresh', runs: 0, trades: 0 });
  });

  it('names what a delete removes', () => {
    const rows = leagueRows(merged, 'Now').slice(1);
    expect(deleteSummary(rows)).toBe(
      "Delete 2 runs, 2 campaign runs and 1,204 trades from Old and Unknown league? This can't be undone.",
    );
  });
});
