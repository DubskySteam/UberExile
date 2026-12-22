// Last inspected items. Main window only, in memory (cleared on restart), except
// pinned entries: they don't count against the recent cap and pins.ts persists them.
import type { GameId } from '@uberexile/domain';
import type { ParsedItem } from '@uberexile/domain/item';
import type { PricePoint } from '@uberexile/domain/market';
import { create } from 'zustand';
import type { CheckStatus, PopupContent, PopupQuote, PopupTrade } from './state';

/** Recent (unpinned) entries kept. */
export const MAX_INSPECTED = 50;
/** Pinned entries allowed. */
export const MAX_PINS = 100;

export interface InspectedItem {
  id: string;
  game: GameId;
  league: string;
  title: string;
  subtitle: string | null;
  status: CheckStatus;
  item: ParsedItem;
  /** null until priced. */
  quote: PopupQuote | null;
  /** Rare items: last trade search; null until searched. */
  trade: PopupTrade | null;
  /** Why there is no price (unpriced / error). */
  message?: string;
  /** Epoch ms of the check. */
  at: number;
  /** Kept across restarts (pins.ts) and outside the recent cap. */
  pinned?: boolean;
  pinnedAt?: number;
  /** Epoch ms the shown price arrived (set when a check ends `priced`). */
  pricedAt?: number;
  /** Restored rare pin: cheapest listing of its last search (the listings aren't stored). */
  savedMinChaos?: number;
}

/** Keeps every pinned entry and the newest MAX_INSPECTED others, in order. */
export function capItems(items: readonly InspectedItem[]): InspectedItem[] {
  let recent = 0;
  return items.filter((i) => i.pinned || ++recent <= MAX_INSPECTED);
}

export const pinCount = (items: readonly InspectedItem[]): number =>
  items.reduce((n, i) => n + (i.pinned ? 1 : 0), 0);

/** Entries inspected or priced since local midnight (the page header's count). */
export function checkedToday(items: readonly InspectedItem[], now: number): number {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return items.filter((i) => Math.max(i.at, i.pricedAt ?? 0) >= midnight).length;
}

/** Rail groups: pins newest-pinned first, then the recent checks in history order. */
export function railGroups(items: readonly InspectedItem[]): {
  pinned: InspectedItem[];
  recent: InspectedItem[];
} {
  return {
    pinned: items.filter((i) => i.pinned).sort((a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0)),
    recent: items.filter((i) => !i.pinned),
  };
}

export const useInspected = create<{
  items: InspectedItem[];
  selectedId: string | null;
  /** Page display modes: why the last check added nothing (cleared by the next recorded check). */
  notice: string | null;
}>(() => ({
  items: [],
  selectedId: null,
  notice: null,
}));

export const setNotice = (notice: string | null) => useInspected.setState({ notice });

let nextId = 0;

/** Adds a check with an item to the top of the list (and selects it). Returns its id (null = not recorded). */
export function recordInspected(
  content: PopupContent,
  game: GameId,
  at: number,
  select = true,
): string | null {
  if (!content.item) return null;
  nextId += 1;
  const entry: InspectedItem = {
    id: `${at}:${nextId}`,
    game,
    league: content.league,
    title: content.title,
    subtitle: content.subtitle,
    status: content.status,
    item: content.item,
    quote: content.quote ?? null,
    trade: content.trade ?? null,
    message: content.message,
    at,
  };
  useInspected.setState((s) => ({
    items: capItems([entry, ...s.items]),
    selectedId: select ? entry.id : s.selectedId,
    notice: null,
  }));
  return entry.id;
}

/** Updates an entry in place (status, price, message, league); keeps the selection. */
export function updateInspected(
  id: string,
  content: Pick<PopupContent, 'status' | 'quote' | 'trade' | 'message'> & {
    league?: string;
    /** Kept price (re-check without a result): when it was really fetched. */
    pricedAt?: number;
  },
  now = Date.now(),
): void {
  const priced = content.status === 'priced';
  useInspected.setState((s) => ({
    items: s.items.map((i) =>
      i.id === id
        ? {
            ...i,
            status: content.status,
            quote: content.quote ?? null,
            trade: content.trade ?? null,
            message: content.message,
            league: content.league ?? i.league,
            pricedAt: content.pricedAt ?? (priced ? now : i.pricedAt),
            // A fresh price replaces a restored pin's saved one.
            savedMinChaos: priced ? undefined : i.savedMinChaos,
          }
        : i,
    ),
  }));
}

/**
 * Pins or unpins an entry. Returns false when pinning would exceed MAX_PINS. An unpinned
 * entry becomes the newest recent check, so the recent cap drops the oldest one, not it.
 */
export function togglePin(id: string, now = Date.now()): boolean {
  const { items } = useInspected.getState();
  const entry = items.find((i) => i.id === id);
  if (!entry) return false;
  if (entry.pinned) {
    const unpinned = { ...entry, pinned: undefined, pinnedAt: undefined };
    useInspected.setState({ items: capItems([unpinned, ...items.filter((i) => i.id !== id)]) });
    return true;
  }
  if (pinCount(items) >= MAX_PINS) return false;
  useInspected.setState({
    items: items.map((i) => (i.id === id ? { ...i, pinned: true, pinnedAt: now } : i)),
  });
  return true;
}

/** Adds restored pins (pins.ts) behind the current entries; ids already present are skipped. */
export function addPins(pins: readonly InspectedItem[]): void {
  useInspected.setState((s) => {
    const ids = new Set(s.items.map((i) => i.id));
    return { items: [...s.items, ...pins.filter((p) => !ids.has(p.id))] };
  });
}

export const findInspected = (id: string): InspectedItem | undefined =>
  useInspected.getState().items.find((i) => i.id === id);

/** % change between the price `back` points before the last one and the last one; null if unknown. */
export function changePct(points: readonly PricePoint[], back: number): number | null {
  if (back < 1) return null;
  const last = points.at(-1);
  const then = points.at(-1 - back);
  if (!last || !then || then.chaos <= 0) return null;
  return ((last.chaos - then.chaos) / then.chaos) * 100;
}

/** Chaos per divine at check time, from the quote (for the chart's divine toggle). */
export const divineRate = (quote: PopupQuote): number | null =>
  quote.divine && quote.divine > 0 ? quote.chaos / quote.divine : null;

/** Chart rows in the chosen unit; divine needs a known rate. */
export function chartRows(
  quote: PopupQuote,
  unit: 'chaos' | 'divine',
): { date: string; value: number }[] {
  const rate = divineRate(quote);
  if (unit === 'divine' && !rate) return [];
  return quote.points.map((p) => ({
    date: p.date,
    value: unit === 'chaos' ? p.chaos : p.chaos / (rate ?? 1),
  }));
}

/** Days of poe.ninja history the dashboard chart shows. */
export const HISTORY_DAYS = 30;

export interface DashboardSeries {
  points: PricePoint[];
  change24h: number | null;
  change7d: number | null;
  fromHistory: boolean;
}

const dayMs = 86_400_000;

/** Change of the last point vs the latest point at least `days` calendar days earlier. */
export function changeSinceDays(points: readonly PricePoint[], days: number): number | null {
  const last = points.at(-1);
  if (!last) return null;
  const cutoff = new Date(Date.parse(last.date) - days * dayMs).toISOString().slice(0, 10);
  const then = points.findLast((p) => p.date <= cutoff);
  if (!then || then.chaos <= 0) return null;
  return ((last.chaos - then.chaos) / then.chaos) * 100;
}

/**
 * Prefer the daily history endpoint (last 30 days, changes by calendar date, since it has gaps);
 * fall back to the 7-day sparkline. The quote's price is today's point when history lacks one,
 * so the chart ends at the headline price.
 */
export function dashboardSeries(
  quote: PopupQuote,
  history: PricePoint[] | undefined,
  today: string,
): DashboardSeries {
  if (history && history.length >= 2) {
    const last = history.at(-1);
    const all =
      last && last.date < today ? [...history, { date: today, chaos: quote.chaos }] : history;
    const points = all.slice(-HISTORY_DAYS);
    return {
      points,
      change24h: changeSinceDays(points, 1),
      change7d: changeSinceDays(points, 7),
      fromHistory: true,
    };
  }
  const points = quote.points;
  return {
    points,
    change24h: changePct(points, 1),
    change7d: changePct(points, points.length - 1),
    fromHistory: false,
  };
}
