// Rows and wording of Settings → Data → Data per league.
import type { LeagueDataKind } from '@/core/data/main';

export interface LeagueRow {
  league: string;
  lastAt: number;
  runs: number;
  trades: number;
  runsLabel: string;
  tradesLabel: string;
}

const plural = (n: number, one: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;

export const leagueName = (league: string): string => league || 'Unknown league';

/** Merged counts → rows; the selected league is listed even before it has data. */
export function leagueRows(
  merged: readonly {
    league: string;
    lastAt: number;
    counts: Partial<Record<LeagueDataKind, number>>;
  }[],
  current: string,
): LeagueRow[] {
  const rows = merged.map((m) => {
    const runs = m.counts.runs ?? 0;
    const trades = m.counts.trades ?? 0;
    return {
      league: m.league,
      lastAt: m.lastAt,
      runs,
      trades,
      runsLabel: plural(runs, 'run'),
      tradesLabel: plural(trades, 'trade'),
    };
  });
  if (current && !rows.some((r) => r.league === current)) {
    rows.unshift({
      league: current,
      lastAt: 0,
      runs: 0,
      trades: 0,
      runsLabel: plural(0, 'run'),
      tradesLabel: plural(0, 'trade'),
    });
  }
  return rows;
}

/** "Delete 380 runs and 1,204 trades from Necropolis and Affliction?" */
export function deleteSummary(rows: readonly LeagueRow[]): string {
  const runs = rows.reduce((n, r) => n + r.runs, 0);
  const trades = rows.reduce((n, r) => n + r.trades, 0);
  const what = [runs > 0 ? plural(runs, 'run') : '', trades > 0 ? plural(trades, 'trade') : '']
    .filter(Boolean)
    .join(' and ');
  const names = rows.map((r) => leagueName(r.league));
  const leagues =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
  return `Delete ${what || 'the play time'} from ${leagues}? This can't be undone.`;
}
