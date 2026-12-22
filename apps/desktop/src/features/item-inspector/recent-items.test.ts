import { parseItem } from '@uberexile/domain/item';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  changePct,
  changeSinceDays,
  chartRows,
  checkedToday,
  dashboardSeries,
  HISTORY_DAYS,
  MAX_INSPECTED,
  MAX_PINS,
  pinCount,
  railGroups,
  recordInspected,
  togglePin,
  updateInspected,
  useInspected,
} from './recent-items';
import type { PopupContent, PopupQuote } from './state';

const ITEM = parseItem(
  ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n'),
  'poe1',
);
if (!ITEM) throw new Error('fixture text must parse');

const points = [
  { date: '2026-11-15', chaos: 100 },
  { date: '2026-11-20', chaos: 200 },
  { date: '2026-11-21', chaos: 150 },
];
const quoteOf = (chaos = 150, divine: number | null = 0.25): PopupQuote => ({
  chaos,
  divine,
  listings: 20,
  confidence: 'high',
  quantity: 1,
  points,
});
const priced = (title: string, chaos = 150, divine: number | null = 0.25): PopupContent => ({
  status: 'priced',
  title,
  subtitle: null,
  league: 'Standard',
  item: ITEM,
  quote: quoteOf(chaos, divine),
});
const inspected = (title: string): PopupContent => ({
  status: 'inspected',
  title,
  subtitle: null,
  league: 'Standard',
  item: ITEM,
});

describe('inspected history', () => {
  beforeEach(() => useInspected.setState({ items: [], selectedId: null, notice: null }, true));

  it('records checks newest first and selects the new one', () => {
    const first = recordInspected(priced('Tabula Rasa'), 'poe1', 1);
    const second = recordInspected(inspected('Divine Orb'), 'poe1', 1);
    const { items, selectedId } = useInspected.getState();
    expect(items.map((i) => i.title)).toEqual(['Divine Orb', 'Tabula Rasa']);
    expect(first).not.toBe(second);
    expect(selectedId).toBe(second);
  });

  it('keeps unpriced items, ignores checks without an item, keeps the newest 50', () => {
    expect(recordInspected({ ...inspected('x'), item: undefined }, 'poe1', 1)).toBeNull();
    recordInspected({ ...inspected('Rare'), status: 'unpriced', message: 'later' }, 'poe1', 1);
    expect(useInspected.getState().items[0]).toMatchObject({ status: 'unpriced', quote: null });
    for (let i = 0; i < MAX_INSPECTED + 3; i++) recordInspected(priced(`I${i}`), 'poe1', i);
    expect(useInspected.getState().items).toHaveLength(MAX_INSPECTED);
    expect(useInspected.getState().items[0]?.title).toBe(`I${MAX_INSPECTED + 2}`);
  });

  it('updateInspected prices an entry in place without changing the selection', () => {
    const id = recordInspected(inspected('Divine Orb'), 'poe1', 1);
    const other = recordInspected(inspected('Other'), 'poe1', 2);
    if (!id) throw new Error('missing');
    updateInspected(id, { status: 'priced', quote: quoteOf(), league: 'Keepers' });
    const { items, selectedId } = useInspected.getState();
    expect(selectedId).toBe(other);
    expect(items.find((i) => i.id === id)).toMatchObject({
      status: 'priced',
      league: 'Keepers',
      quote: { chaos: 150 },
    });
  });

  it('24h and 7d change from the points', () => {
    expect(changePct(points, 1)).toBeCloseTo(-25, 9);
    expect(changePct(points, 2)).toBeCloseTo(50, 9);
    expect(changePct(points, 5)).toBeNull();
    expect(changePct([], 1)).toBeNull();
    const one = [{ date: '2026-11-21', chaos: 5 }];
    expect(changePct(one, one.length - 1)).toBeNull();
  });

  it('chart rows in chaos or divine (rate from the quote)', () => {
    const quote = quoteOf(150, 0.25);
    expect(chartRows(quote, 'chaos').map((r) => r.value)).toEqual([100, 200, 150]);
    expect(chartRows(quote, 'divine').map((r) => r.value)).toEqual([
      100 / 600,
      200 / 600,
      150 / 600,
    ]);
    expect(chartRows({ ...quote, divine: null }, 'divine')).toEqual([]);
  });

  it('dashboard prefers the daily history (last 30 days) over the sparkline', () => {
    const quote = quoteOf(150, 0.25);
    const today = '2026-11-26';
    expect(dashboardSeries(quote, undefined, today)).toMatchObject({
      points: quote.points,
      change24h: changePct(quote.points, 1),
      fromHistory: false,
    });
    expect(dashboardSeries(quote, [{ date: today, chaos: 1 }], today).fromHistory).toBe(false);
    const days = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 9, 18 + i)).toISOString().slice(0, 10),
      chaos: i + 1,
    }));
    expect(days.at(-1)?.date).toBe(today);
    const series = dashboardSeries(quote, days, today);
    expect(series.fromHistory).toBe(true);
    expect(series.points).toHaveLength(HISTORY_DAYS);
    expect(series.points.at(-1)?.chaos).toBe(40);
    expect(series.change24h).toBeCloseTo(((40 - 39) / 39) * 100, 9);
    expect(series.change7d).toBeCloseTo(((40 - 33) / 33) * 100, 9);
  });

  it('history changes go by calendar date and end at the quote price', () => {
    const quote = quoteOf(150, 0.25);
    // Gaps: no 11-22..11-24, and no point for today.
    const history = [
      { date: '2026-11-18', chaos: 100 },
      { date: '2026-11-19', chaos: 120 },
      { date: '2026-11-21', chaos: 130 },
      { date: '2026-11-25', chaos: 140 },
    ];
    const series = dashboardSeries(quote, history, '2026-11-26');
    expect(series.points.at(-1)).toEqual({ date: '2026-11-26', chaos: 150 });
    expect(series.change24h).toBeCloseTo(((150 - 140) / 140) * 100, 9);
    // 7 days before 11-26 is 11-19.
    expect(series.change7d).toBeCloseTo(((150 - 120) / 120) * 100, 9);
    expect(changeSinceDays([{ date: '2026-11-26', chaos: 1 }], 7)).toBeNull();
  });
});

describe('checkedToday', () => {
  it('counts what was inspected or priced since local midnight', () => {
    const now = new Date(2026, 11, 22, 18, 0).getTime();
    const midnight = new Date(2026, 11, 22).getTime();
    const at = (a: number, pricedAt?: number) =>
      ({ at: a, pricedAt }) as Parameters<typeof checkedToday>[0][number];
    const items = [at(now), at(midnight), at(midnight - 1), at(midnight - 9e7, midnight + 5)];
    expect(checkedToday(items, now)).toBe(3);
    expect(checkedToday([], now)).toBe(0);
  });
});

describe('pins in the history', () => {
  beforeEach(() => useInspected.setState({ items: [], selectedId: null, notice: null }, true));

  const record = (n: number) => {
    for (let i = 0; i < n; i++) recordInspected(priced(`item ${i}`), 'poe1', 1000 + i);
  };

  it('pinned entries survive the recent cap', () => {
    record(1);
    const first = useInspected.getState().items[0]?.id ?? '';
    expect(togglePin(first, 50)).toBe(true);
    record(MAX_INSPECTED + 5);
    const { items } = useInspected.getState();
    expect(items.find((i) => i.id === first)?.pinned).toBe(true);
    expect(items.filter((i) => !i.pinned)).toHaveLength(MAX_INSPECTED);
  });

  it('an unpinned entry becomes the newest recent check; the oldest recent one goes', () => {
    record(MAX_INSPECTED);
    const [newest] = useInspected.getState().items;
    const oldest = useInspected.getState().items.at(-1)?.id ?? '';
    togglePin(oldest);
    record(1);
    const before = useInspected
      .getState()
      .items.filter((i) => !i.pinned)
      .at(-1)?.id;
    togglePin(oldest);
    const { items } = useInspected.getState();
    expect(items).toHaveLength(MAX_INSPECTED);
    expect(items[0]?.id).toBe(oldest);
    expect(items.map((i) => i.id)).not.toContain(before);
    expect(items.map((i) => i.id)).toContain(newest?.id);
  });

  it('refuses more than MAX_PINS pins', () => {
    useInspected.setState({
      items: Array.from({ length: MAX_PINS + 1 }, (_, i) => ({
        id: `p${i}`,
        game: 'poe1' as const,
        league: 'Standard',
        title: 't',
        subtitle: null,
        status: 'inspected' as const,
        item: ITEM,
        quote: null,
        trade: null,
        at: i,
        pinned: i < MAX_PINS || undefined,
      })),
    });
    expect(pinCount(useInspected.getState().items)).toBe(MAX_PINS);
    expect(togglePin(`p${MAX_PINS}`)).toBe(false);
    expect(togglePin('p0')).toBe(true);
    expect(togglePin(`p${MAX_PINS}`)).toBe(true);
  });

  it('railGroups lists pins newest-pinned first, then recent in order', () => {
    record(3);
    const [c, b, a] = useInspected.getState().items.map((i) => i.id);
    togglePin(a ?? '', 10);
    togglePin(c ?? '', 20);
    const groups = railGroups(useInspected.getState().items);
    expect(groups.pinned.map((i) => i.id)).toEqual([c, a]);
    expect(groups.recent.map((i) => i.id)).toEqual([b]);
  });

  it('a new price stamps pricedAt and replaces a saved rare price', () => {
    record(1);
    const id = useInspected.getState().items[0]?.id ?? '';
    useInspected.setState((s) => ({ items: s.items.map((i) => ({ ...i, savedMinChaos: 40 })) }));
    updateInspected(id, { status: 'loading' }, 100);
    expect(useInspected.getState().items[0]).toMatchObject({ savedMinChaos: 40 });
    updateInspected(id, { status: 'priced', quote: quoteOf(10) }, 200);
    expect(useInspected.getState().items[0]).toMatchObject({ pricedAt: 200 });
    expect(useInspected.getState().items[0]?.savedMinChaos).toBeUndefined();
  });
});
