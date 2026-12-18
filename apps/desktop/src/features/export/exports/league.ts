// League recap: one league (the current or the last played) for all characters or one.
import {
  bestDay,
  charactersInRuns,
  lastLeague,
  type MapHistoryRun,
  mostRunMaps,
  runsInRange,
  runsPerWeek,
} from '@uberexile/domain/session';
import { rangeTotals } from '@uberexile/domain/whisper-trade';
import type { ImageSpec, Panel, Tile } from '../image/spec';
import type { LeagueOptions } from '../settings';
import { type ExportContext, leagueStart } from './context';
import {
  clock,
  dateRange,
  GAME_NAME,
  MAP_WORDS,
  money,
  monthDay,
  plural,
  topCurrencies,
} from './format';
import { quickest, runDeaths } from './runs';

/** The league a choice stands for; null when there is no last league yet. */
export function recapLeague(ctx: ExportContext, which: LeagueOptions['which']): string | null {
  if (which === 'current') return ctx.league;
  return lastLeague(ctx.mapHistory, ctx.game, ctx.league)?.league ?? null;
}

/** Characters with runs in the league, for the "One character" list. */
export function recapCharacters(ctx: ExportContext, league: string) {
  return charactersInRuns(
    runsInRange(ctx.mapHistory.runs, 0, Infinity, { game: ctx.game, league }),
  );
}

function playedMs(ctx: ExportContext, league: string): number {
  return ctx.mapHistory.spans
    .filter((s) => s.game === ctx.game && s.league === league)
    .reduce((sum, s) => sum + Math.max(0, s.lastEventAt - s.startedAt), 0);
}

function highlights(runs: readonly MapHistoryRun[], ctx: ExportContext): Panel {
  const rows = [];
  const best = bestDay(runs);
  if (best) {
    rows.push({
      left: 'Best day',
      middle: monthDay(best.start),
      right: plural(best.count, MAP_WORDS[ctx.game].one, MAP_WORDS[ctx.game].many),
    });
  }
  const fast = quickest(runs);
  if (fast)
    rows.push({
      left: 'Fastest run',
      middle: fast.name,
      right: clock(fast.activeMs),
      rightTone: 'success' as const,
    });
  const most = mostRunMaps(runs, 1)[0];
  if (most) rows.push({ left: 'Most run', middle: most.name, right: `${most.count}×` });
  const deaths = runDeaths(runs);
  rows.push({ left: 'Deaths', middle: '', right: String(deaths), rightTone: 'danger' as const });
  return { kind: 'list', title: 'Highlights', rows };
}

export function buildLeague(ctx: ExportContext, o: LeagueOptions): ImageSpec {
  const league = recapLeague(ctx, o.which);
  const base: ImageSpec = { title: 'League recap', subtitle: [], tiles: [], panels: [] };
  if (!league) return { ...base, empty: 'No earlier league played yet' };
  const all = runsInRange(ctx.mapHistory.runs, 0, Infinity, { game: ctx.game, league });
  // A character remembered from another league or game counts as "all characters".
  const character =
    o.character !== null && all.some((r) => r.character?.name === o.character) ? o.character : null;
  const runs = character ? all.filter((r) => r.character?.name === character) : all;
  const start = leagueStart(ctx, league);
  // A loop, not Math.max(...runs): a league can hold more runs than a call takes arguments.
  let lastAt = start ?? 0;
  for (const r of all) lastAt = Math.max(lastAt, r.startedAt);
  for (const sp of ctx.mapHistory.spans) {
    if (sp.game === ctx.game && sp.league === league) lastAt = Math.max(lastAt, sp.lastEventAt);
  }
  const end = o.which === 'current' ? ctx.now : lastAt;
  const who = character ? (charactersInRuns(runs)[0] ?? null) : null;
  const words = MAP_WORDS[ctx.game];
  const spec: ImageSpec = {
    ...base,
    title: ctx.show.league ? league : 'League recap',
    subtitle: [
      ctx.show.league ? 'League recap' : GAME_NAME[ctx.game],
      start === null ? '' : dateRange(start, end + 1),
      who
        ? [
            who.level === null ? '' : `Lv ${who.level}`,
            who.characterClass ?? '',
            ctx.show.characterNames ? who.name : '',
          ]
            .filter(Boolean)
            .join(' ')
        : '',
    ],
  };
  if (runs.length === 0 && start === null)
    return { ...spec, empty: 'Nothing recorded in this league' };

  const has = (s: LeagueOptions['sections'][number]) => o.sections.includes(s);
  const tiles: Tile[] = [];
  if (has('totals')) {
    const hours = playedMs(ctx, league) / 3_600_000;
    tiles.push(
      { label: words.title, value: runs.length.toLocaleString('en-US'), hero: true },
      { label: 'Played', value: `${hours >= 10 ? hours.toFixed(0) : hours.toFixed(1)} h` },
    );
    if (!character)
      tiles.push({ label: 'Characters', value: String(charactersInRuns(all).length) });
  }
  if (has('trades')) {
    const totals = rangeTotals(ctx.trades, {
      from: 0,
      to: Infinity,
      side: 'sold',
      game: ctx.game,
      league,
    });
    tiles.push({ label: 'Items sold', value: totals.trades.toLocaleString('en-US') });
    const earned = topCurrencies(totals.earned);
    if (earned.length > 0) tiles.push({ label: 'Earned', lines: earned.map(money) });
  }
  spec.tiles = tiles;
  const panels: Panel[] = [];
  if (has('weeks') && start !== null) {
    const weeks = runsPerWeek(runs, start, end + 1);
    const max = Math.max(0, ...weeks.map((w) => w.count));
    panels.push({
      kind: 'bars',
      title: `${words.title} per week`,
      bars: weeks.map((w, i) => ({
        label: `W${i + 1}`,
        value: w.count,
        valueLabel: weeks.length > 12 ? undefined : String(w.count),
        tone: w.count === max && max > 0 ? 'highlight' : 'base',
      })),
    });
  }
  if (has('highlights') && runs.length > 0) panels.push(highlights(runs, ctx));
  spec.panels = panels;
  if (tiles.length === 0 && panels.length === 0) spec.empty = 'Pick at least one section';
  return spec;
}
