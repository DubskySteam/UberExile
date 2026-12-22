// Campaign run: one finished run of the league, act by act, against the best run or the sum of
// best segments.
import {
  bestRun,
  categoryLabel,
  compareRun,
  type NumberedRun,
  numberedRuns,
  type SplitRow,
  type SplitRun,
  sameCategory,
} from '@uberexile/domain/splits';
import type { Bar, ImageSpec, ListRow, Panel, Tile } from '../image/spec';
import type { CampaignOptions } from '../settings';
import { type ExportContext, leaguePart } from './context';
import { clock } from './format';

/** How many acts the swings list shows. */
const SWINGS = 6;

export interface CampaignRunEntry extends NumberedRun {
  /** Faster than every finished run of its category before it. */
  newBest: boolean;
}

const total = (run: SplitRun) => run.splits.at(-1) ?? 0;

function leagueRuns(ctx: ExportContext) {
  return ctx.campaignRuns.find((e) => e.game === ctx.game && e.league === ctx.league)?.state;
}

/** The league's finished runs, newest first, for the Run list. */
export function finishedRuns(ctx: ExportContext): CampaignRunEntry[] {
  const s = leagueRuns(ctx);
  if (!s) return [];
  return numberedRuns(s)
    .filter((e) => e.run.finishedAt !== null)
    .map((e) => {
      const before = bestRun(
        s.runs.filter(
          (r) => r.startedAt < e.run.startedAt && sameCategory(r.category, e.run.category),
        ),
      );
      return { ...e, newBest: before !== null && total(e.run) < total(before) };
    })
    .reverse();
}

/** `−7:28`, `+6:39`, `0:00`. */
export const signed = (ms: number) =>
  `${ms <= -1000 ? '−' : ms >= 1000 ? '+' : ''}${clock(Math.abs(ms))}`;

/** `Run 3 · SC · 5:51:02, a new best`, for the Run list. */
export const runLabel = (e: CampaignRunEntry) =>
  `Run ${e.number} · ${categoryLabel(e.run.category)} · ${clock(total(e.run))}${e.newBest ? ', a new best' : ''}`;

interface Swing {
  row: SplitRow;
  segment: number;
  /** Segment minus the one compared with: below 0 is faster. */
  swing: number;
}

function swings(rows: readonly SplitRow[], o: CampaignOptions, best: SplitRun | null): Swing[] {
  return rows.flatMap((row, i) => {
    if (row.segment === null) return [];
    const bestRunSegment =
      best && row.bestSplit !== null ? row.bestSplit - (best.splits[i - 1] ?? 0) : null;
    const against = o.compare === 'sum' ? row.bestSegment : bestRunSegment;
    return against === null ? [] : [{ row, segment: row.segment, swing: row.segment - against }];
  });
}

export function buildCampaign(ctx: ExportContext, o: CampaignOptions): ImageSpec {
  const base: ImageSpec = { title: 'Campaign run', subtitle: [], tiles: [], panels: [] };
  const runs = finishedRuns(ctx);
  const entry = runs.find((e) => e.run.startedAt === o.run) ?? runs[0];
  const s = leagueRuns(ctx);
  if (!entry || !s) return { ...base, empty: 'No finished campaign run in this league yet' };
  const { run } = entry;
  // Only runs of the same category race each other.
  const every = [...s.runs, ...(s.live ? [s.live] : [])].filter((r) =>
    sameCategory(r.category, run.category),
  );
  const c = compareRun(run, every, ctx.game);
  // A lone run is only compared with itself: nothing to say against it.
  const others = every.some((r) => r.startedAt !== run.startedAt && r.splits.length > 0);
  const earlier = every.some((r) => r.startedAt < run.startedAt && r.splits.length > 0);
  const against = o.compare === 'sum' ? 'the sum of best' : 'your best run';
  const swingsTitle =
    o.compare === 'sum' ? 'Biggest swings vs sum of best' : 'Biggest swings vs your best run';
  const spec: ImageSpec = {
    ...base,
    subtitle: [
      run.characterClass ?? '',
      run.level === null ? '' : `Level ${run.level}`,
      leaguePart(ctx),
      categoryLabel(run.category),
      `Run ${entry.number}${entry.newBest ? ', a new best' : ''}`,
    ],
  };
  const all = others ? swings(c.rows, o, c.best) : [];
  const worst = all.reduce<Swing | null>(
    (w, x) => (x.swing > 0 && (!w || x.swing > w.swing) ? x : w),
    null,
  );
  // Faster than every run before it, as the Campaign Splits page marks them: a later run that beat
  // an act doesn't take it away.
  const newBests = c.rows.filter((r) => r.mark === 'best').length;
  const has = (section: CampaignOptions['sections'][number]) => o.sections.includes(section);

  const tiles: Tile[] = [];
  if (has('totals')) {
    tiles.push({ label: 'Final time', value: clock(total(run)), hero: true });
    const reference = o.compare === 'sum' ? c.sumOfBest : c.best && total(c.best);
    if (others && reference !== null) {
      const ms = total(run) - reference;
      tiles.push({
        // Short enough for a tile; "Against your best run" gets cut.
        label: o.compare === 'sum' ? 'Vs sum of best' : 'Vs your best run',
        value: signed(ms),
        tone: ms < 0 ? 'success' : ms > 0 ? 'danger' : undefined,
      });
    }
    if (earlier) tiles.push({ label: 'New bests', value: `${newBests} of ${c.rows.length}` });
    if (c.sumOfBest !== null) tiles.push({ label: 'Sum of best', value: clock(c.sumOfBest) });
    tiles.push({ label: 'Deaths', value: String(run.deaths.reduce((n, d) => n + d, 0)) });
  }
  spec.tiles = tiles;

  const panels: Panel[] = [];
  if (has('chart')) {
    panels.push({
      kind: 'bars',
      title: 'Time per act',
      // The first run has nothing to be faster than.
      ...(earlier ? { note: [{ text: 'Gold: a new best segment', tone: 'accent' as const }] } : {}),
      bars: c.rows.map(
        (r): Bar => ({
          label: String(r.act),
          value: r.segment ?? 0,
          valueLabel: r.segment === null ? undefined : clock(r.segment),
          tone: r.mark === 'best' ? 'highlight' : r === worst?.row ? 'danger' : 'base',
        }),
      ),
    });
  }
  if (has('swings') && all.length > 0) {
    const rows = [...all]
      .sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing))
      .slice(0, SWINGS)
      .map(
        (x): ListRow => ({
          left: `Act ${x.row.act}`,
          middle: clock(x.segment),
          right: signed(x.swing),
          rightTone: x.swing < 0 ? 'success' : x.swing > 0 ? 'danger' : undefined,
        }),
      );
    panels.push({ kind: 'list', title: swingsTitle, rows });
  }
  spec.panels = panels;
  if (tiles.length === 0 && panels.length === 0) spec.empty = 'Pick at least one section';
  const lost = worst
    ? ` Act ${worst.row.act} lost the most against ${against}: ${clock(worst.swing)}.`
    : '';
  const acts = newBests === 1 ? 'act is a new best' : 'acts are new bests';
  const bests = earlier ? `${newBests} of ${c.rows.length} ${acts}.` : '';
  spec.insight = `${bests}${lost}`.trim() || undefined;
  return spec;
}
