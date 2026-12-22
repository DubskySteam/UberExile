// Map runs image: totals for a window, a chart (runs per day or run times) and one list.
import {
  deathsPerMap,
  fastestRuns,
  type MapHistoryRun,
  mapStats,
  mostRunMaps,
  runsInRange,
} from '@uberexile/domain/session';
import type { ImageSpec, ListRow, Panel } from '../image/spec';
import type { MapsOptions } from '../settings';
import { type ExportContext, leaguePart, timeWindow } from './context';
import {
  addDays,
  clock,
  dayStart,
  daysBetween,
  MAP_WORDS,
  monthDay,
  plural,
  rate,
  weekday,
} from './format';
import { averageMs, clockOr, quickest, runStrip } from './runs';

function perDay(
  runs: readonly MapHistoryRun[],
  from: number,
  to: number,
  now: number,
  noun: string,
): Panel {
  const days = daysBetween(from, to);
  const bars = Array.from({ length: days }, (_, i) => {
    const start = addDays(from, i);
    const end = addDays(from, i + 1);
    const count = runs.filter((r) => r.startedAt >= start && r.startedAt < end).length;
    return { start, count };
  });
  const many = days > 14;
  const today = dayStart(now);
  return {
    kind: 'bars',
    title: `${noun} per day`,
    bars: bars.map((b) => ({
      label: weekday(b.start),
      value: b.count,
      valueLabel: many ? undefined : String(b.count),
      tone: b.start === today ? 'highlight' : 'base',
    })),
    axis: many
      ? [
          monthDay(bars[0]?.start ?? from),
          monthDay(bars[Math.floor(days / 2)]?.start ?? from),
          monthDay(bars.at(-1)?.start ?? from),
        ]
      : undefined,
  };
}

function list(runs: readonly MapHistoryRun[], kind: MapsOptions['list'], noun: string): Panel {
  if (kind === 'fastest') {
    return {
      kind: 'list',
      title: 'Fastest runs',
      rows: fastestRuns(runs, 5).map(
        (r): ListRow => ({
          left: r.name,
          middle: monthDay(r.startedAt),
          right: clock(r.activeMs),
          rightTone: 'success',
        }),
      ),
    };
  }
  if (kind === 'deaths') {
    return {
      kind: 'list',
      title: 'Deaths per map',
      rows: deathsPerMap(runs, 5).map((d) => ({
        left: d.name,
        middle: plural(d.runs, 'run'),
        right: plural(d.deaths, 'death'),
        rightTone: 'danger',
      })),
    };
  }
  return {
    kind: 'list',
    title: `Most run ${noun.toLowerCase()}`,
    note: 'runs · average',
    rows: mostRunMaps(runs, 5).map((m) => ({
      left: m.name,
      middle: String(m.count),
      right: clockOr(m.avgMs),
    })),
  };
}

export function buildMaps(ctx: ExportContext, o: MapsOptions): ImageSpec {
  const words = MAP_WORDS[ctx.game];
  const w = timeWindow(ctx, o.range, o);
  const filter = { game: ctx.game, league: ctx.league };
  const runs = runsInRange(ctx.mapHistory.runs, w.from, w.to, filter);
  const spec: ImageSpec = {
    title: `${words.title.slice(0, -1)} runs`,
    subtitle: [w.label, leaguePart(ctx)],
    tiles: [],
    panels: [],
  };
  if (runs.length === 0) return { ...spec, empty: `No ${words.many} in this range` };

  const stats = mapStats(ctx.mapHistory, w.from, w.to, filter);
  const hours = stats.mapsPerHour ? stats.count / stats.mapsPerHour : null;
  spec.tiles = [
    { label: words.title, value: stats.count.toLocaleString('en-US') },
    {
      label: 'Played',
      value: hours === null ? '–' : `${hours >= 10 ? hours.toFixed(0) : hours.toFixed(1)} h`,
    },
    { label: 'Per hour', value: rate(stats.mapsPerHour) },
    { label: 'Average', value: clockOr(averageMs(runs)) },
    { label: 'Fastest', value: clockOr(quickest(runs)?.activeMs), tone: 'success' },
  ];
  const most = mostRunMaps(runs, 1)[0];
  if (most && most.count > 1) {
    const avg = most.avgMs === null ? '' : `, ${clock(most.avgMs)} on average`;
    spec.insight = `${most.name} was your most run ${words.one}: ${most.count} times${avg}.`;
  }
  spec.panels = [
    o.chart === 'times'
      ? runStrip('Run times', runs, w.to - 1)
      : perDay(runs, w.from, w.to, ctx.now, words.title),
    list(runs, o.list, words.title),
  ];
  return spec;
}
