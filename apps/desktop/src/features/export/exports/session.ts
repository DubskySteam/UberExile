// Session summary image: the current session from the tracker, or an earlier play session from
// the stored history (which knows runs, time and deaths, and levels only from its runs).
import {
  type PlaySpan,
  playSessions,
  type SessionCharacter,
  spanNumbers,
} from '@uberexile/domain/session';
import { rangeTotals } from '@uberexile/domain/whisper-trade';
import type { Chip, ImageSpec, Panel } from '../image/spec';
import type { SessionOptions } from '../settings';
import { type ExportContext, leaguePart } from './context';
import {
  hoursMinutes,
  MAP_WORDS,
  money,
  plural,
  rate,
  timeOfDay,
  topCurrencies,
  weekdayDate,
} from './format';
import { averageMs, clockOr, quickest, runStrip } from './runs';

interface SessionView {
  from: number;
  to: number;
  league: string;
  runs: { startedAt: number; activeMs: number; deaths?: number }[];
  deaths: number;
  levelUps: number | null;
  character: SessionCharacter | null;
}

/** Earlier play sessions to pick from: every one that ended before the current session. */
export function earlierSessions(ctx: ExportContext): PlaySpan[] {
  return playSessions(ctx.mapHistory, ctx.game).filter(
    (s) => s.lastEventAt < ctx.session.startedAt,
  );
}

function view(ctx: ExportContext, o: SessionOptions): SessionView | null {
  if (o.which === 'current') {
    const s = ctx.session;
    return {
      from: s.startedAt,
      to: ctx.now,
      league: ctx.league,
      runs: s.maps,
      deaths: s.deaths,
      levelUps: s.levelUps,
      character: s.character,
    };
  }
  const earlier = earlierSessions(ctx);
  const span = o.which === 'previous' ? earlier[0] : earlier.find((s) => s.startedAt === o.picked);
  if (!span) return null;
  const n = spanNumbers(ctx.mapHistory, span);
  const last = n.runs.at(-1)?.character ?? null;
  return {
    from: span.startedAt,
    to: span.lastEventAt,
    league: span.league,
    runs: n.runs,
    deaths: n.deaths,
    levelUps: n.levelFrom !== null && n.levelTo !== null ? n.levelTo - n.levelFrom : null,
    character: last,
  };
}

function characterLine(c: SessionCharacter | null, withName: boolean): string {
  if (!c) return '';
  const who = [c.level === null ? '' : `Lv ${c.level}`, c.characterClass ?? ''].filter(Boolean);
  if (withName) who.push(c.name);
  return who.join(' ');
}

export function buildSession(ctx: ExportContext, o: SessionOptions): ImageSpec {
  const v = view(ctx, o);
  const words = MAP_WORDS[ctx.game];
  if (!v) {
    return {
      title: 'Session summary',
      subtitle: [],
      tiles: [],
      panels: [],
      empty: 'No earlier session stored yet',
    };
  }
  const has = (s: SessionOptions['sections'][number]) => o.sections.includes(s);
  const playMs = Math.max(0, v.to - v.from);
  const spec: ImageSpec = {
    title: 'Session summary',
    subtitle: [
      `${weekdayDate(v.from)} · ${timeOfDay(v.from)} – ${timeOfDay(v.to)}`,
      leaguePart(ctx, v.league),
      has('character') ? characterLine(v.character, ctx.show.characterNames) : '',
    ],
    tiles: [],
    panels: [],
  };
  if (has('numbers')) {
    spec.tiles = [
      { label: 'Session time', value: hoursMinutes(playMs), hero: true },
      { label: words.title, value: String(v.runs.length) },
      { label: 'Per hour', value: rate(playMs > 0 ? v.runs.length / (playMs / 3_600_000) : null) },
      { label: 'Average', value: clockOr(averageMs(v.runs)) },
      { label: 'Fastest', value: clockOr(quickest(v.runs)?.activeMs), tone: 'success' },
    ];
  }
  const chips: Chip[] = [];
  if (has('numbers')) {
    chips.push({
      parts: [
        { text: `${v.deaths} `, tone: 'danger' },
        { text: v.deaths === 1 ? 'death' : 'deaths', tone: 'muted' },
      ],
    });
    if (v.levelUps !== null) {
      chips.push({
        parts: [
          { text: `${v.levelUps} ` },
          { text: v.levelUps === 1 ? 'level-up' : 'level-ups', tone: 'muted' },
        ],
      });
    }
  }
  if (has('trades')) {
    const totals = rangeTotals(ctx.trades, {
      from: v.from,
      to: v.to + 1,
      side: 'sold',
      game: ctx.game,
      league: v.league,
    });
    chips.push({
      parts: [
        { text: `${totals.trades} ` },
        { text: totals.trades === 1 ? 'item sold' : 'items sold', tone: 'muted' },
      ],
    });
    const earned = topCurrencies(totals.earned);
    if (earned.length > 0) {
      chips.push({
        parts: [
          ...earned.flatMap((c) => [money(c), { text: ' ' }]),
          { text: 'earned', tone: 'muted' },
        ],
      });
    }
  }
  if (chips.length > 0) spec.chips = chips;
  if (v.runs.length > 0 && v.deaths === 0) {
    spec.insight = `No deaths in ${plural(v.runs.length, words.one, words.many)}.`;
  }
  const panels: Panel[] = [];
  if (has('runs') && v.runs.length > 0) panels.push(runStrip('Runs this session', v.runs, v.to));
  else if (has('runs')) spec.empty = `No ${words.many} run in this session`;
  spec.panels = panels;
  if (panels.length === 0 && spec.tiles.length === 0 && chips.length === 0) {
    spec.empty = 'Pick at least one section';
  }
  return spec;
}
