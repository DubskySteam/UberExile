import { parseItem } from '@uberexile/domain/item';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPins, type PinsIo, type StoredPin, startPins, toStoredPin } from './pins';
import { type InspectedItem, MAX_PINS, togglePin, useInspected } from './recent-items';
import type { PopupQuote } from './state';

const TEXT = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');
const ITEM = parseItem(TEXT, 'poe1');
if (!ITEM) throw new Error('fixture text must parse');

const QUOTE: PopupQuote = {
  chaos: 800,
  divine: 1,
  listings: 120,
  confidence: 'high',
  quantity: 1,
  points: [{ date: '2026-11-20', chaos: 790 }],
  history: { type: 'Currency', detailsId: 'divine-orb' },
};

const entry = (id: string, over: Partial<InspectedItem> = {}): InspectedItem => ({
  id,
  game: 'poe1',
  league: 'Standard',
  title: 'Divine Orb',
  subtitle: null,
  status: 'priced',
  item: ITEM,
  quote: QUOTE,
  trade: null,
  at: 1000,
  pricedAt: 2000,
  pinned: true,
  pinnedAt: 3000,
  ...over,
});

const stored = (id: string, over: Partial<StoredPin> = {}): StoredPin => ({
  ...toStoredPin(entry(id)),
  ...over,
});

const ids = (list: readonly unknown[]) => list.map((p) => (p as { id?: string }).id);

describe('loadPins', () => {
  it('restores a pin with its item and price', () => {
    const { pins, unreadable } = loadPins([stored('a')]);
    expect(pins[0]).toMatchObject({
      id: 'a',
      status: 'priced',
      quote: QUOTE,
      pinned: true,
      pinnedAt: 3000,
      pricedAt: 2000,
    });
    expect(pins[0]?.item).toEqual(ITEM);
    expect(unreadable).toEqual([]);
  });

  it('keeps unreadable entries (malformed, not an item, over the cap) to write them back', () => {
    const bad = [{ ...stored('b'), id: '' }, { ...stored('c'), itemText: 'just text' }, { x: 1 }];
    const many = Array.from({ length: MAX_PINS + 2 }, (_, i) => stored(`n${i}`));
    const { pins, unreadable } = loadPins([stored('a'), ...bad, stored('a'), ...many]);
    expect(pins).toHaveLength(MAX_PINS);
    expect(pins.filter((p) => p.id === 'a')).toHaveLength(1); // exact duplicate skipped
    expect(unreadable).toEqual([...bad, many.at(-3), many.at(-2), many.at(-1)]);
  });

  it('a bad quote drops only the price; a rare keeps its saved cheapest price', () => {
    const { pins } = loadPins([stored('a', { quote: { chaos: 'x' } as never, minChaos: 45 })]);
    expect(pins[0]).toMatchObject({ status: 'inspected', quote: null, savedMinChaos: 45 });
  });
});

function fakeIo(initial: unknown) {
  const writes: unknown[][] = [];
  let fail = false;
  const io: PinsIo = {
    read: async () => {
      if (fail) throw new Error('unreadable');
      return initial;
    },
    write: async (pins) => {
      writes.push([...pins]);
    },
  };
  return { io, writes, failReads: () => (fail = true) };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('startPins', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
  });
  afterEach(() => vi.useRealTimers());

  it('loads pins into the history without writing, then saves pin changes (debounced)', async () => {
    const { io, writes } = fakeIo([stored('a')]);
    const stop = startPins(io);
    await flush();
    expect(useInspected.getState().items.map((i) => i.id)).toEqual(['a']);
    vi.advanceTimersByTime(1000);
    expect(writes).toHaveLength(0);

    useInspected.setState((s) => ({ items: [entry('b', { pinned: undefined }), ...s.items] }));
    vi.advanceTimersByTime(1000);
    expect(writes).toHaveLength(0); // an unpinned entry is not saved

    togglePin('b', 5000);
    togglePin('a');
    vi.advanceTimersByTime(1000);
    expect(writes).toHaveLength(1);
    expect(ids(writes[0] ?? [])).toEqual(['b']);
    stop();
  });

  it('writes unreadable stored pins back untouched', async () => {
    const future = { ...stored('f'), itemText: 'Rarity: ???', extra: 'from a newer app' };
    const { io, writes } = fakeIo([stored('a'), future]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stop = startPins(io);
    await flush();
    togglePin('a');
    vi.advanceTimersByTime(1000);
    expect(writes.at(-1)).toEqual([future]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    stop();
  });

  it('keeps pins made before the file was read and saves them with the stored ones', async () => {
    const { io, writes } = fakeIo([stored('a')]);
    useInspected.setState({ items: [entry('early')] });
    const stop = startPins(io);
    await flush();
    vi.advanceTimersByTime(1000);
    expect(ids(writes.at(-1) ?? []).sort()).toEqual(['a', 'early']);
    stop();
  });

  it('never saves after a failed load or an unknown file format', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const make of [
      () => {
        const f = fakeIo([]);
        f.failReads();
        return f;
      },
      () => fakeIo({ version: 2, pins: [] }),
    ]) {
      useInspected.setState({ items: [] });
      const { io, writes } = make();
      const stop = startPins(io);
      await flush();
      useInspected.setState({ items: [entry('x')] });
      vi.advanceTimersByTime(1000);
      stop();
      expect(writes).toHaveLength(0);
    }
    error.mockRestore();
  });

  it('writes a pending save on dispose', async () => {
    const { io, writes } = fakeIo(undefined);
    const stop = startPins(io);
    await flush();
    useInspected.setState({ items: [entry('x')] });
    stop();
    expect(ids(writes.at(-1) ?? [])).toEqual(['x']);
  });
});
