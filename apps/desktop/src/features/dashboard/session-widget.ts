// The zone and session widget: which stats it can show, their fixed order and their text.
// Overlay-safe and pure: the overlay widget and the Overlays page preview both render `widgetView`.
import type { GameId } from '@uberexile/domain';
import { averageMapMs, mapsPerHour, type SessionState } from '@uberexile/domain/session';
import { formatDuration } from '@/shared/lib/time';
import { capitalize, formatRate, MAP_NOUN } from './format';

/** Stat ids, persisted in settings: append-only. This order is the display order. */
export const SESSION_STATS = [
  'level',
  'deaths',
  'level-ups',
  'maps',
  'maps-per-hour',
  'average',
  'session-time',
  'zone',
] as const;
export type SessionStat = (typeof SESSION_STATS)[number];

export const DEFAULT_WIDGET_STATS: readonly SessionStat[] = [
  'level',
  'deaths',
  'level-ups',
  'maps-per-hour',
  'zone',
];

/** Horizontal grows to the right (one row of stats), vertical grows down (one stat per row). */
export const WIDGET_LAYOUTS = ['horizontal', 'vertical'] as const;
export type WidgetLayout = (typeof WIDGET_LAYOUTS)[number];

/** Known ids only, each once, in display order (unknown ids come from a newer version). */
export function orderStats(ids: readonly string[]): SessionStat[] {
  return SESSION_STATS.filter((id) => ids.includes(id));
}

/** The checkbox label on the Overlays page. */
export function statLabel(stat: SessionStat, game: GameId): string {
  const noun = MAP_NOUN[game];
  const Many = capitalize(noun.many);
  const labels: Record<SessionStat, string> = {
    level: 'Character level',
    deaths: 'Deaths',
    'level-ups': 'Level-ups',
    maps: `${Many} this session`,
    'maps-per-hour': `${Many} per hour`,
    average: `Average ${noun.one} time`,
    'session-time': 'Session time',
    zone: 'Current zone and time',
  };
  return labels[stat];
}

export type StatTone = 'danger' | 'success' | 'accent' | null;

export interface StatCell {
  id: SessionStat;
  /** Row label in the vertical layout. */
  label: string;
  value: string;
  /** Words around the value in the horizontal layout ("Lv 94", "7.8 maps/h"). */
  before: string;
  after: string;
  tone: StatTone;
}

export interface WidgetView {
  /** The zone line: null when not picked, 'waiting' before the first zone change. */
  zone: { name: string; areaLevel: number | null; time: string } | 'waiting' | null;
  /** Session time: on the zone line when horizontal, the last row when vertical. */
  sessionTime: StatCell | null;
  /** Every other picked stat, in order. */
  cells: StatCell[];
}

export interface WidgetInput {
  session: SessionState | null;
  /** The shown character's level (the stored last character when the log hasn't named one). */
  level: number | null;
  stats: readonly SessionStat[];
  game: GameId;
}

const DASH = '–';

export function widgetView({ session, level, stats, game }: WidgetInput, now: number): WidgetView {
  const noun = MAP_NOUN[game];
  const Many = capitalize(noun.many);
  const ms = (v: number | null) => (v !== null ? formatDuration(v) : DASH);
  const count = (v: number | undefined) => (v !== undefined ? String(v) : DASH);
  const cell = (
    id: SessionStat,
    label: string,
    value: string,
    words: { before?: string; after?: string; tone?: StatTone } = {},
  ): StatCell => ({
    id,
    label,
    value,
    before: words.before ?? '',
    after: words.after ?? '',
    tone: words.tone ?? null,
  });
  const deaths = session?.deaths ?? 0;
  const levelUps = session?.levelUps ?? 0;
  const make: Record<Exclude<SessionStat, 'zone'>, () => StatCell> = {
    level: () => cell('level', 'Level', level !== null ? String(level) : DASH, { before: 'Lv' }),
    deaths: () =>
      cell('deaths', 'Deaths', count(session?.deaths), {
        before: 'deaths',
        tone: deaths > 0 ? 'danger' : null,
      }),
    'level-ups': () =>
      cell('level-ups', 'Level-ups', count(session?.levelUps), {
        before: 'level-ups',
        tone: levelUps > 0 ? 'success' : null,
      }),
    maps: () => cell('maps', Many, count(session?.maps.length), { after: noun.many }),
    'maps-per-hour': () =>
      cell('maps-per-hour', `${Many} / hour`, formatRate(session && mapsPerHour(session, now)), {
        after: `${noun.many}/h`,
        tone: 'accent',
      }),
    average: () =>
      cell('average', 'Average', ms(session && averageMapMs(session, now)), { before: 'avg' }),
    'session-time': () =>
      cell('session-time', 'Session', ms(session && now - session.startedAt), {
        before: 'session',
      }),
  };
  const picked = orderStats(stats);
  const zone = session?.zone;
  return {
    zone: !picked.includes('zone')
      ? null
      : zone
        ? { name: zone.name, areaLevel: zone.areaLevel, time: formatDuration(now - zone.enteredAt) }
        : 'waiting',
    sessionTime: picked.includes('session-time') ? make['session-time']() : null,
    cells: picked.flatMap((id) => (id === 'zone' || id === 'session-time' ? [] : [make[id]()])),
  };
}
