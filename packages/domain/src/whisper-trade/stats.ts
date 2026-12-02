// Summaries of finished trades for the history view: totals since a moment (today, this session)
// and totals per calendar day.
import { type HistoryEntry, localDay, pricePaid } from './ledger';

export interface CurrencyAmount {
  currency: string;
  amount: number;
}

export interface TradeTotals {
  /** Every finished trade, priced or not. */
  trades: number;
  /** Received from buyers (incoming trades), currencies by name. */
  earned: CurrencyAmount[];
  /** Paid to sellers (outgoing trades), currencies by name. */
  spent: CurrencyAmount[];
}

export interface DayTotals extends TradeTotals {
  /** Day key from `dayKey`, e.g. `2026-11-21`. */
  day: string;
}

class Totals {
  trades = 0;
  private readonly earned = new Map<string, number>();
  private readonly spent = new Map<string, number>();

  add(e: HistoryEntry): void {
    this.trades += 1;
    const price = pricePaid(e.request);
    if (!price) return;
    const into = e.direction === 'incoming' ? this.earned : this.spent;
    into.set(price.currency, (into.get(price.currency) ?? 0) + price.amount);
  }

  result(): TradeTotals {
    const list = (m: Map<string, number>) =>
      [...m]
        .map(([currency, amount]) => ({ currency, amount }))
        .sort((a, b) => a.currency.localeCompare(b.currency));
    return { trades: this.trades, earned: list(this.earned), spent: list(this.spent) };
  }
}

/** Totals of the trades finished at or after `since` (epoch ms). */
export function totalsSince(history: readonly HistoryEntry[], since: number): TradeTotals {
  const t = new Totals();
  for (const e of history) if (e.finishedAt >= since) t.add(e);
  return t.result();
}

/** Epoch ms of local midnight on the day of `now`. */
export const startOfDay = (now: number): number => new Date(now).setHours(0, 0, 0, 0);

/**
 * The last `days` local calendar days up to and including the day of `now`, oldest first.
 * Days without trades are included (zero), so a chart keeps its spacing.
 */
export function recentDays(
  history: readonly HistoryEntry[],
  days: number,
  now: number,
  dayKey: (ms: number) => string = localDay,
): DayTotals[] {
  const keys: string[] = [];
  const d = new Date(now);
  d.setHours(12, 0, 0, 0); // noon: stepping back a day never lands on the wrong date across DST
  for (let i = 0; i < days; i++) {
    keys.unshift(dayKey(d.getTime()));
    d.setDate(d.getDate() - 1);
  }
  const byDay = new Map(keys.map((k) => [k, new Totals()]));
  for (const e of history) byDay.get(dayKey(e.finishedAt))?.add(e);
  return keys.map((day) => ({ day, ...(byDay.get(day) ?? new Totals()).result() }));
}

/** Totals per day that has at least one trade, newest day first. */
export function totalsByDay(
  history: readonly HistoryEntry[],
  dayKey: (ms: number) => string = localDay,
): DayTotals[] {
  const byDay = new Map<string, Totals>();
  for (const e of history) {
    const day = dayKey(e.finishedAt);
    let t = byDay.get(day);
    if (!t) {
      t = new Totals();
      byDay.set(day, t);
    }
    t.add(e);
  }
  return [...byDay]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, t]) => ({ day, ...t.result() }));
}
