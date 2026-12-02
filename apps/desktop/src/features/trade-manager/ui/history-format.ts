// Pure helpers for the history side: amounts, day labels and grouping by day.
import type { HistoryEntry } from '@uberexile/domain/whisper-trade';

const amountFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

/** `1250`, `2.5`: no trailing zeros, at most two decimals. */
export const formatAmount = (n: number): string => amountFormat.format(n);

/** Local `Date` of a `YYYY-MM-DD` day key. */
const dayDate = (day: string): Date => {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** "Today", "Yesterday", or a short date like "Thu, 19 Nov". */
export function dayLabel(day: string, today: string, yesterday: string): string {
  if (day === today) return 'Today';
  if (day === yesterday) return 'Yesterday';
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
