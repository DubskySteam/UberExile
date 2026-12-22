// Rows and wording of Settings → Data → Data per league.
import type { LeagueDataKind } from '@/core/data/main';

export interface LeagueRow {
  league: string;
  lastAt: number;
  runs: number;
  trades: number;
  /** Timed campaign runs (Campaign Splits). */
  campaign: number;
  runsLabel: string;
  tradesLabel: string;
  /** Empty when there are none. */
  campaignLabel: string;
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
    const campaign = m.counts.splits ?? 0;
    return {
      league: m.league,
      lastAt: m.lastAt,
      runs,
      trades,
      campaign,
      runsLabel: plural(runs, 'run'),
      tradesLabel: plural(trades, 'trade'),
      campaignLabel: campaign > 0 ? plural(campaign, 'campaign run') : '',
    };
  });
  if (current && !rows.some((r) => r.league === current)) {
    rows.unshift({
      league: current,
      lastAt: 0,
      runs: 0,
      trades: 0,
      campaign: 0,
      runsLabel: plural(0, 'run'),
      tradesLabel: plural(0, 'trade'),
      campaignLabel: '',
    });
  }
  return rows;
}

const list = (items: readonly string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');

/** "Delete 380 runs, 2 campaign runs and 1,204 trades from Necropolis and Affliction?" */
export function deleteSummary(rows: readonly LeagueRow[]): string {
  const sum = (pick: (r: LeagueRow) => number) => rows.reduce((n, r) => n + pick(r), 0);
  const what = list(
    [
      [sum((r) => r.runs), 'run'] as const,
      [sum((r) => r.campaign), 'campaign run'] as const,
      [sum((r) => r.trades), 'trade'] as const,
    ]
      .filter(([n]) => n > 0)
      .map(([n, one]) => plural(n, one)),
  );
  const leagues = list(rows.map((r) => leagueName(r.league)));
  return `Delete ${what || 'the play time'} from ${leagues}? This can't be undone.`;
}
