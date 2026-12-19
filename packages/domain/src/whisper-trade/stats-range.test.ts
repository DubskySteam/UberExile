import { describe, expect, it } from 'vitest';
import {
  busiestDay,
  type HistoryEntry,
  parseTradeWhisper,
  pruneTradeHistory,
  rangeDays,
  rangeTotals,
  sanitizeHistory,
  TRADE_HISTORY_MAX_AGE_MS,
  type TradeDirection,
  type TradeRange,
  topTrades,
  tradesInRange,
} from './index';

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();

const item = (amount: number | null, currency: string, league = 'Standard') => {
  const price = amount === null ? '' : ` listed for ${amount} ${currency}`;
  const r = parseTradeWhisper(
    `Hi, I would like to buy your Goldrim Leather Cap${price} in ${league} (stash tab "x"; position: left 1, top 1)`,
    'poe1',
  );
  if (!r) throw new Error('fixture');
  return r;
};

const entry = (
  id: string,
  finishedAt: number,
  opts: {
    dir?: TradeDirection;
    amount?: number | null;
    currency?: string;
    league?: string;
    game?: 'poe1' | 'poe2';
  } = {},
): HistoryEntry => ({
  id,
  direction: opts.dir ?? 'incoming',
  player: 'Bob',
  request: item(opts.amount === undefined ? 1 : opts.amount, opts.currency ?? 'chaos', opts.league),
  finishedAt,
  ...(opts.game ? { game: opts.game } : {}),
});

const week: TradeRange = { from: at(12, 0), to: at(19, 0), side: 'all' };

describe('tradesInRange', () => {
  const h = [
    entry('in', at(13)),
    entry('before', at(11)),
    entry('end', at(19, 0)),
    entry('bought', at(14), { dir: 'outgoing' }),
    entry('poe2', at(15), { game: 'poe2' }),
    entry('league', at(16), { league: 'Hardcore' }),
  ];
  const ids = (r: Partial<TradeRange>) => tradesInRange(h, { ...week, ...r }).map((e) => e.id);

  it('keeps [from, to) only', () => {
    expect(ids({})).toEqual(['in', 'bought', 'poe2', 'league']);
  });
  it('filters by side', () => {
    expect(ids({ side: 'sold' })).toEqual(['in', 'poe2', 'league']);
    expect(ids({ side: 'bought' })).toEqual(['bought']);
  });
  it('filters by game; entries without a game match every game', () => {
    expect(ids({ game: 'poe1' })).toEqual(['in', 'bought', 'league']);
    expect(ids({ game: 'poe2' })).toEqual(['in', 'bought', 'poe2', 'league']);
  });
  it('filters by the league from the whisper', () => {
    expect(ids({ league: 'Hardcore' })).toEqual(['league']);
  });
});

describe('rangeTotals and rangeDays', () => {
  const h = [
    entry('a', at(13), { amount: 10 }),
    entry('b', at(13, 18), { amount: 2, currency: 'divine' }),
    entry('c', at(15), { amount: 5 }),
    entry('d', at(15), { dir: 'outgoing', amount: 3 }),
  ];

  it('sums earned and spent per currency', () => {
    expect(rangeTotals(h, week)).toEqual({
      trades: 4,
      earned: [
        { currency: 'chaos', amount: 15 },
        { currency: 'divine', amount: 2 },
      ],
      spent: [{ currency: 'chaos', amount: 3 }],
    });
  });

  it('lists every day of the range, empty ones included', () => {
    const days = rangeDays(h, { ...week, side: 'sold' });
    expect(days.map((d) => d.day)).toEqual([
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(days.map((d) => d.trades)).toEqual([0, 2, 0, 1, 0, 0, 0]);
  });

  it('a range inside one day gives that day', () => {
    expect(
      rangeDays(h, { from: at(13, 9), to: at(13, 20), side: 'all' }).map((d) => d.day),
    ).toEqual(['2026-12-13']);
  });

  it('busiestDay picks the most trades, the earliest on a tie, null when empty', () => {
    expect(busiestDay(rangeDays(h, week))?.day).toBe('2026-12-13');
    expect(busiestDay(rangeDays([], week))).toBeNull();
  });
});

describe('topTrades', () => {
  const h = [
    entry('c100', at(13), { amount: 100 }),
    entry('d1', at(13), { amount: 1, currency: 'divine' }),
    entry('d3', at(14), { amount: 3, currency: 'divine' }),
    entry('alch', at(15), { amount: 500, currency: 'alch' }),
    entry('free', at(16), { amount: null }),
  ];

  it('by price: currency rank, then amount; other currencies after, unpriced last', () => {
    expect(topTrades(h, 'price').map((e) => e.id)).toEqual(['d3', 'd1', 'c100', 'alch', 'free']);
  });
  it('by newest', () => {
    expect(topTrades(h, 'newest', 2).map((e) => e.id)).toEqual(['free', 'alch']);
  });
});

describe('stored history', () => {
  it('pruneTradeHistory drops entries past the age limit and keeps the list when none go', () => {
    const now = at(18);
    const h = [entry('new', now), entry('old', now - TRADE_HISTORY_MAX_AGE_MS - 1)];
    expect(pruneTradeHistory(h, now).map((e) => e.id)).toEqual(['new']);
    const fresh = [entry('new', now)];
    expect(pruneTradeHistory(fresh, now)).toBe(fresh);
  });

  it('sanitizeHistory keeps old entries without a game and drops an unknown game', () => {
    const raw = [
      entry('old', 1),
      { ...entry('bad', 2), game: 'poe3' },
      entry('two', 3, { game: 'poe2' }),
    ];
    expect(sanitizeHistory(raw).map((e) => e.id)).toEqual(['old', 'two']);
  });
});
