// Pinned items: persisted in inspector-pins.json so they survive a restart. Main window
// only. A pin stores its item as text (re-parsed on load, so parser fixes apply to old pins) plus
// its last price. Rare trade listings are not stored (stale within minutes): a restored rare keeps
// only its cheapest price, and "Check price" searches again. Nothing is fetched on load.
// It keeps its own load/save instead of createPersistedStore: it saves a filtered view of the
// recent-items store, writes unreadable entries back untouched, and never saves over a file in an
// unknown format.
import { type GameId, isGameId } from '@uberexile/domain';
import { itemToText, parseItem } from '@uberexile/domain/item';
import { z } from 'zod';
import { readDataKey, writeDataKey } from '@/core/storage';
import { addPins, type InspectedItem, MAX_PINS, pinCount, useInspected } from './recent-items';
import type { PopupQuote } from './state';

export const PINS_FILE = 'inspector-pins.json';
export const PINS_KEY = 'pins';
const SAVE_DEBOUNCE_MS = 500;

const quoteSchema = z.object({
  chaos: z.number(),
  divine: z.number().nullable(),
  listings: z.number().nullable(),
  confidence: z.enum(['high', 'low']),
  quantity: z.number(),
  points: z.array(z.object({ date: z.string(), chaos: z.number() })),
  ninjaUrl: z.string().optional(),
  gemLevelUsed: z.number().optional(),
  // NinjaType is a string union; an unknown value only makes the history request miss.
  history: z.object({ type: z.string(), detailsId: z.string() }).optional(),
});

const pinSchema = z.object({
  id: z.string().min(1),
  game: z.custom<GameId>((v) => isGameId(v)),
  league: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  itemText: z.string().min(1),
  /** Checked on its own: a bad quote drops only the price, not the pin. */
  quote: z.unknown(),
  minChaos: z.number().nullable(),
  at: z.number(),
  pricedAt: z.number().nullable(),
  pinnedAt: z.number(),
});

export type StoredPin = Omit<z.infer<typeof pinSchema>, 'quote'> & { quote: PopupQuote | null };

export function toStoredPin(e: InspectedItem): StoredPin {
  return {
    id: e.id,
    game: e.game,
    league: e.league,
    title: e.title,
    subtitle: e.subtitle,
    itemText: itemToText(e.item),
    // While a re-check runs the entry keeps its last quote, so that is what gets saved.
    quote: e.quote,
    minChaos: e.trade?.summary.minChaos ?? e.savedMinChaos ?? null,
    at: e.at,
    pricedAt: e.pricedAt ?? null,
    pinnedAt: e.pinnedAt ?? e.at,
  };
}

/** A stored pin back as a history entry; null when its text no longer parses as an item. */
export function fromStoredPin(p: StoredPin): InspectedItem | null {
  const item = parseItem(p.itemText, p.game);
  if (!item) return null;
  return {
    id: p.id,
    game: p.game,
    league: p.league,
    title: p.title,
    subtitle: p.subtitle,
    item,
    status: p.quote ? 'priced' : 'inspected',
    quote: p.quote,
    trade: null,
    at: p.at,
    pinned: true,
    pinnedAt: p.pinnedAt,
    pricedAt: p.pricedAt ?? undefined,
    savedMinChaos: p.quote ? undefined : (p.minChaos ?? undefined),
  };
}

/**
 * File entries → pins (at most MAX_PINS; exact duplicates skipped). Entries that can't be read
 * now (malformed, from a newer app, no longer parsing, over the cap) come back in `unreadable`
 * and are written back untouched, so a parser bug can never delete pins for good.
 */
export function loadPins(raw: readonly unknown[]): {
  pins: InspectedItem[];
  unreadable: unknown[];
} {
  const pins: InspectedItem[] = [];
  const unreadable: unknown[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const parsed = pinSchema.safeParse(r);
    if (parsed.success && seen.has(parsed.data.id)) continue;
    const quote = parsed.success ? quoteSchema.safeParse(parsed.data.quote) : null;
    const pin =
      parsed.success && pins.length < MAX_PINS
        ? fromStoredPin({
            ...parsed.data,
            quote: quote?.success ? (quote.data as PopupQuote) : null,
          })
        : null;
    if (!pin) {
      unreadable.push(r);
      continue;
    }
    seen.add(pin.id);
    pins.push(pin);
  }
  return { pins, unreadable };
}

export interface PinsIo {
  read(): Promise<unknown>;
  write(pins: readonly unknown[]): Promise<void>;
}

const DISK_IO: PinsIo = {
  read: () => readDataKey(PINS_FILE, PINS_KEY),
  write: (pins) => writeDataKey(PINS_FILE, PINS_KEY, pins),
};

const pinnedOf = (items: readonly InspectedItem[]) => items.filter((i) => i.pinned);
const sameEntries = (a: readonly InspectedItem[], b: readonly InspectedItem[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** Loads the pins, then saves whenever a pinned entry changes. Returns a disposer. */
export function startPins(io: PinsIo = DISK_IO): () => void {
  let loaded = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Stored entries this version can't show; written back as they were (see loadPins). */
  let unreadable: unknown[] = [];
  const write = () =>
    io
      .write([...pinnedOf(useInspected.getState().items).map(toStoredPin), ...unreadable])
      .catch((e: unknown) => console.error('inspector pins: save failed', e));
  const save = () => {
    if (!loaded) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void write();
    }, SAVE_DEBOUNCE_MS);
  };

  // Entries are replaced on every change, so a reference compare finds pinned-entry edits.
  const unsubscribe = useInspected.subscribe((s, prev) => {
    if (!sameEntries(pinnedOf(s.items), pinnedOf(prev.items))) save();
  });
  io.read()
    .then((raw) => {
      if (stopped) return;
      // Not a list (another format?): don't touch the file this session.
      if (raw !== undefined && !Array.isArray(raw)) {
        console.error('inspector pins: unknown file contents; not saving this session');
        return;
      }
      // Pins made before the file was read are kept and saved together with the stored ones.
      const early = pinCount(useInspected.getState().items) > 0;
      const result = loadPins(raw ?? []);
      unreadable = result.unreadable;
      if (unreadable.length > 0) {
        console.warn(
          `inspector pins: ${unreadable.length} stored pins can't be shown; kept in the file`,
        );
      }
      addPins(result.pins);
      loaded = true;
      if (early) save();
    })
    .catch((e: unknown) => {
      // Stay unloaded: saving now would overwrite the unreadable file with this session's pins.
      console.error('inspector pins: load failed; not saving this session', e);
    });

  return () => {
    stopped = true;
    unsubscribe();
    if (timer) {
      clearTimeout(timer);
      timer = null;
      void write();
    }
  };
}
