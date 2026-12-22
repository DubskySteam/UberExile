// Pure helpers for the history side: amounts, day labels, grouping by day, the last 7 days of
// sales and the best-day insight. Amounts stay per currency as traded: no conversion.
import {
  byCurrencyRank,
  type CurrencyAmount,
  type DayTotals,
  type HistoryEntry,
  rangeDays,
  startOfDay,
} from '@uberexile/domain/whisper-trade';
import { shortCurrency } from '../format';

const amountFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

/** `1250`, `2.5`: no trailing zeros, at most two decimals. */
export const formatAmount = (n: number): string => amountFormat.format(n);

/** `2 div 41 c`: most valuable first, short currency names. */
export const formatShort = (list: readonly CurrencyAmount[]): string =>
  byCurrencyRank(list)
    .map((a) => `${formatAmount(a.amount)} ${shortCurrency(a.currency)}`)
    .join(' ');

/** `1 divine and 20 chaos`, for a sentence. */
export function formatSpoken(list: readonly CurrencyAmount[]): string {
  const parts = byCurrencyRank(list).map((a) => `${formatAmount(a.amount)} ${a.currency}`);
  return parts.length < 2
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** Local `Date` of a `YYYY-MM-DD` day key. */
const dayDate = (day: string): Date => {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const DAY_MS = 86_400_000;
const longWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const shortWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

/** `Monday` for a day key. */
export const weekdayOf = (day: string): string => longWeekday.format(dayDate(day));

/** `Mon`, or `Today`. */
export const shortDayLabel = (day: string, today: string): string =>
  day === today ? 'Today' : shortWeekday.format(dayDate(day));

/** "Today", "Monday 21" within the last week, else a short date like "Thu, 19 Nov". */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  const back = Math.round((dayDate(today).getTime() - dayDate(day).getTime()) / DAY_MS);
  if (back > 0 && back < 7) return `${weekdayOf(day)} ${dayDate(day).getDate()}`;
  return dayDate(day).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export interface DayGroup {
  day: string;
  entries: HistoryEntry[];
}

/** Consecutive entries of the same day, in the order given (the ledger is newest first). */
export function groupByDay(
  entries: readonly HistoryEntry[],
  dayKey: (ms: number) => string,
): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const e of entries) {
    const day = dayKey(e.finishedAt);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(e);
    else groups.push({ day, entries: [e] });
  }
  return groups;
}

/** Local midnight six calendar days back: the start of "the last 7 days" (setDate keeps DST right). */
export function weekStart(now: number): number {
  const d = new Date(startOfDay(now));
  d.setDate(d.getDate() - 6);
  return d.getTime();
}

/** The next local midnight: the end of today. */
export function nextMidnight(now: number): number {
  const d = new Date(startOfDay(now));
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** Sales on each of the last 7 local days, oldest first, days without sales included. */
export const salesPerDay = (
  entries: readonly HistoryEntry[],
  now: number,
  dayKey?: (ms: number) => string,
): DayTotals[] =>
  rangeDays(entries, { from: weekStart(now), to: nextMidnight(now), side: 'sold' }, dayKey);

const sales = (n: number): string => `${n} ${n === 1 ? 'sale' : 'sales'}`;

/** "Monday was your best day: 5 sales, 1 divine and 20 chaos." null without a sale. */
export function bestDayInsight(best: DayTotals | null, today: string): string | null {
  if (!best) return null;
  const earned = best.earned.length > 0 ? `, ${formatSpoken(best.earned)}` : '';
  const who = best.day === today ? 'Today is' : `${weekdayOf(best.day)} was`;
  return `${who} your best day: ${sales(best.trades)}${earned}.`;
}
