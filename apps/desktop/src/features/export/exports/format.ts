// Text for export images: durations, dates, money. English, like the rest of the app.
import type { GameId } from '@uberexile/domain';
import type { CurrencyAmount } from '@uberexile/domain/whisper-trade';
import type { TextPart, Tone } from '../image/spec';

const DAY_MS = 24 * 60 * 60 * 1000;

/** `3h 42m`, `42m`, `0m`. */
export function hoursMinutes(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

/** Run time: `6:12`, `1:02:03`. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** `5.7`, `12`, `–`. */
export function rate(perHour: number | null): string {
  if (perHour === null || !Number.isFinite(perHour)) return '–';
  return perHour >= 10 ? perHour.toFixed(0) : perHour.toFixed(1);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', opts);
const MONTH_DAY = fmt({ month: 'short', day: 'numeric' });
const WEEKDAY_DATE = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
const WEEKDAY = fmt({ weekday: 'short' });
const WEEKDAY_LONG = fmt({ weekday: 'long' });
const TIME = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** `Dec 12`. */
export const monthDay = (ms: number): string => MONTH_DAY.format(ms);
/** `Sun, Dec 13`. */
export const weekdayDate = (ms: number): string => WEEKDAY_DATE.format(ms);
/** `Sun`. */
export const weekday = (ms: number): string => WEEKDAY.format(ms);
/** 'Sunday'. */
export const weekdayLong = (ms: number): string => WEEKDAY_LONG.format(ms);
/** `14:12`. */
export const timeOfDay = (ms: number): string => TIME.format(ms);

/** `Dec 12 – Dec 18, 2026`, or `Dec 18, 2026` for one day. `to` is exclusive. */
export function dateRange(from: number, to: number): string {
  const last = Math.max(from, to - 1);
  const year = new Date(last).getFullYear();
  const a = monthDay(from);
  const b = monthDay(last);
  return a === b ? `${b}, ${year}` : `${a} – ${b}, ${year}`;
}

/** Local midnight of the day of `ms`. */
export function dayStart(ms: number): number {
  return new Date(ms).setHours(0, 0, 0, 0);
}

/** Local midnight `days` calendar days after the day of `ms` (DST safe). */
export function addDays(ms: number, days: number): number {
  const d = new Date(dayStart(ms));
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** `YYYY-MM-DD` → local midnight; null when blank or invalid. */
export function parseDay(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Local `YYYY-MM-DD` of `ms`. */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const daysBetween = (from: number, to: number): number =>
  Math.max(1, Math.round((dayStart(to - 1) - dayStart(from)) / DAY_MS) + 1);

const CURRENCY_TONE: Record<string, Tone> = { divine: 'divine', chaos: 'chaos' };

const amount = (n: number): string =>
  Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(1);

/** `6 divine` in the currency's colour. */
export function money(c: CurrencyAmount): TextPart {
  return { text: `${amount(c.amount)} ${c.currency}`, tone: CURRENCY_TONE[c.currency] ?? 'text' };
}

const RANK = ['mirror', 'divine', 'exalted', 'chaos'];
const rank = (c: string) => (RANK.includes(c) ? RANK.indexOf(c) : RANK.length);

/** The most valuable currencies first (same fixed rank as top trades), at most `limit`. */
export function topCurrencies(list: readonly CurrencyAmount[], limit = 2): CurrencyAmount[] {
  return [...list]
    .sort((a, b) => rank(a.currency) - rank(b.currency) || b.amount - a.amount)
    .slice(0, limit);
}

/** `1 divine and 20 chaos`: the most valuable two, in words. */
export const moneyWords = (list: readonly CurrencyAmount[]): string =>
  topCurrencies(list)
    .map((c) => money(c).text)
    .join(' and ');

/** What a map run is called: PoE 2 players run waystones. */
export const MAP_WORDS: Record<GameId, { one: string; many: string; title: string }> = {
  poe1: { one: 'map', many: 'maps', title: 'Maps' },
  poe2: { one: 'waystone', many: 'waystones', title: 'Waystones' },
};

export const GAME_NAME: Record<GameId, string> = {
  poe1: 'Path of Exile 1',
  poe2: 'Path of Exile 2',
};

/** `1 death`, `2 deaths`. */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
