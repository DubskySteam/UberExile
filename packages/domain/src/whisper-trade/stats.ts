// Summaries of finished trades for the history view: totals since a moment (today, this session)
// and totals per calendar day.
import type { GameId } from '../game';
import type { HistorySide } from './history-filter';
import { entryLeague, type HistoryEntry, localDay, pricePaid } from './ledger';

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

/** A window of finished trades: `[from, to)` epoch ms, a side, and optionally one game and league. */
export interface TradeRange {
  from: number;
  to: number;
  side: HistorySide;
  /** Entries stored before the game was recorded match every game. */
  game?: GameId;
  league?: string;
}

/** Entries in the range, in the order given. Sold = incoming, bought = outgoing. */
export function tradesInRange(history: readonly HistoryEntry[], r: TradeRange): HistoryEntry[] {
  return history.filter(
    (e) =>
      e.finishedAt >= r.from &&
      e.finishedAt < r.to &&
      (r.side === 'all' || (r.side === 'sold') === (e.direction === 'incoming')) &&
      (r.game === undefined || e.game === undefined || e.game === r.game) &&
      (r.league === undefined || entryLeague(e) === r.league),
  );
}

/** Totals of the trades in the range. */
export function rangeTotals(history: readonly HistoryEntry[], r: TradeRange): TradeTotals {
  const t = new Totals();
  for (const e of tradesInRange(history, r)) t.add(e);
  return t.result();
}

/**
 * One entry per local calendar day from the day of `from` to the day of `to - 1`, oldest first,
 * days without trades included (zero) so a chart keeps its spacing.
 */
export function rangeDays(
  history: readonly HistoryEntry[],
  r: TradeRange,
  dayKey: (ms: number) => string = localDay,
): DayTotals[] {
  const keys: string[] = [];
  const d = new Date(r.from);
  d.setHours(12, 0, 0, 0); // noon: stepping a day never lands on the wrong date across DST
  const last = dayKey(Math.max(r.from, r.to - 1));
  for (let i = 0; i < 400; i++) {
    const key = dayKey(d.getTime());
    keys.push(key);
    if (key >= last) break;
    d.setDate(d.getDate() + 1);
  }
  const byDay = new Map(keys.map((k) => [k, new Totals()]));
  for (const e of tradesInRange(history, r)) byDay.get(dayKey(e.finishedAt))?.add(e);
  return keys.map((day) => ({ day, ...(byDay.get(day) ?? new Totals()).result() }));
}

/** The day with the most trades (the earliest on a tie); null when no day has any. */
export function busiestDay(days: readonly DayTotals[]): DayTotals | null {
  let best: DayTotals | null = null;
  for (const d of days) if (d.trades > 0 && (!best || d.trades > best.trades)) best = d;
  return best;
}

/**
 * Most valuable first without any price lookup: a fixed rank of the big currencies, then the
 * amount. Unlisted currencies come after them, unpriced trades last.
 */
const CURRENCY_RANK: readonly string[] = ['mirror', 'divine', 'exalted', 'chaos'];

const rankOf = (currency: string): number => {
  const i = CURRENCY_RANK.indexOf(currency);
  return i === -1 ? CURRENCY_RANK.length : i;
};

/** Amounts most valuable currency first (see CURRENCY_RANK), the rest by name. */
export function byCurrencyRank(list: readonly CurrencyAmount[]): CurrencyAmount[] {
  return [...list].sort(
    (a, b) => rankOf(a.currency) - rankOf(b.currency) || a.currency.localeCompare(b.currency),
  );
}

export type TopTradesBy = 'price' | 'newest';

/** The first `limit` entries by price (see CURRENCY_RANK) or by finish time, newest first. */
export function topTrades(
  entries: readonly HistoryEntry[],
  by: TopTradesBy,
  limit = 5,
): HistoryEntry[] {
  const sorted = [...entries];
  if (by === 'newest') sorted.sort((a, b) => b.finishedAt - a.finishedAt);
  else
    sorted.sort((a, b) => {
      const pa = pricePaid(a.request);
      const pb = pricePaid(b.request);
      if (!pa || !pb) return (pa ? 0 : 1) - (pb ? 0 : 1) || b.finishedAt - a.finishedAt;
      return (
        rankOf(pa.currency) - rankOf(pb.currency) ||
        pb.amount - pa.amount ||
        b.finishedAt - a.finishedAt
      );
    });
  return sorted.slice(0, limit);
}
