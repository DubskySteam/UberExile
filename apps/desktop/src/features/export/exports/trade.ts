// Trade history image: totals, sales per day and the top trades for a time window.
import {
  busiestDay,
  type HistoryEntry,
  pricePaid,
  rangeDays,
  rangeTotals,
  type TradeRange,
  topTrades,
  tradesInRange,
} from '@uberexile/domain/whisper-trade';
import type { ImageSpec, ListRow, Panel, Tile } from '../image/spec';
import type { TradeOptions } from '../settings';
import { type ExportContext, leaguePart, timeWindow } from './context';
import {
  daysBetween,
  money,
  moneyWords,
  monthDay,
  parseDay,
  plural,
  topCurrencies,
  weekday,
  weekdayDate,
  weekdayLong,
} from './format';

const axisDay = (day: string | undefined): string => {
  const at = day ? parseDay(day) : null;
  return at === null ? '' : monthDay(at);
};

const SIDE_LABEL = { sold: 'Sold', bought: 'Bought', all: 'Sold and bought' } as const;

const itemOf = (e: HistoryEntry): string =>
  e.request.kind === 'item'
    ? e.request.item
    : `${e.request.want.amount ?? ''} ${e.request.want.item}`.trim();

function topRow(e: HistoryEntry, ctx: ExportContext): ListRow {
  const price = pricePaid(e.request);
  const who = e.direction === 'incoming' ? `to ${e.player}` : `from ${e.player}`;
  const part = price ? money(price) : { text: 'no price', tone: 'muted' as const };
  return {
    left: itemOf(e),
    middle: ctx.show.otherNames ? who : weekday(e.finishedAt),
    right: part.text,
    rightTone: part.tone,
  };
}

/** "Monday was your best day: 5 sales, 1 divine and 20 chaos." Only for ranges of several days. */
function bestDayLine(
  days: ReturnType<typeof rangeDays>,
  noun: string,
  side: TradeOptions['side'],
): string | undefined {
  const best = busiestDay(days);
  const at = best && days.length > 1 ? parseDay(best.day) : null;
  if (!best || at === null) return undefined;
  const day = weekdayLong(at);
  const count = plural(best.trades, noun);
  if (side === 'sold' && best.earned.length > 0) {
    return `${day} was your best day: ${count}, ${moneyWords(best.earned)}.`;
  }
  return `${day} was your busiest day: ${count}.`;
}

export function buildTrade(ctx: ExportContext, o: TradeOptions): ImageSpec {
  const w = timeWindow(ctx, o.range, o);
  const range: TradeRange = {
    from: w.from,
    to: w.to,
    side: o.side,
    game: ctx.game,
    league: ctx.league,
  };
  const entries = tradesInRange(ctx.trades, range);
  const spec: ImageSpec = {
    title: 'Trade history',
    subtitle: [w.label, leaguePart(ctx), SIDE_LABEL[o.side]],
    tiles: [],
    panels: [],
  };
  if (entries.length === 0) return { ...spec, empty: 'No trades in this range' };

  const days = rangeDays(ctx.trades, range);
  const noun = o.side === 'bought' ? 'purchase' : o.side === 'sold' ? 'sale' : 'trade';
  spec.insight = bestDayLine(days, noun, o.side);
  if (o.sections.includes('totals')) {
    const totals = rangeTotals(ctx.trades, range);
    const busiest = busiestDay(days);
    const tiles: Tile[] = [
      {
        label: o.side === 'bought' ? 'Items bought' : o.side === 'sold' ? 'Items sold' : 'Trades',
        value: totals.trades.toLocaleString('en-US'),
      },
    ];
    if (o.side !== 'bought' && totals.earned.length > 0) {
      tiles.push({ label: 'Earned', lines: topCurrencies(totals.earned).map(money) });
    }
    if (o.side !== 'sold' && totals.spent.length > 0) {
      tiles.push({ label: 'Spent', lines: topCurrencies(totals.spent).map(money) });
    }
    if (busiest) {
      const at = parseDay(busiest.day) ?? w.from;
      tiles.push({
        label: 'Busiest day',
        lines: [{ text: weekdayDate(at) }, { text: plural(busiest.trades, noun), tone: 'muted' }],
      });
    }
    tiles.push({ label: 'Per day', value: (totals.trades / daysBetween(w.from, w.to)).toFixed(1) });
    spec.tiles = tiles;
  }

  const panels: Panel[] = [];
  if (o.sections.includes('days')) {
    const max = Math.max(...days.map((d) => d.trades));
    const many = days.length > 14;
    panels.push({
      kind: 'bars',
      title: `${noun === 'trade' ? 'Trades' : `${noun[0]?.toUpperCase()}${noun.slice(1)}s`} per day`,
      bars: days.map((d) => ({
        label: weekday(parseDay(d.day) ?? 0),
        value: d.trades,
        valueLabel: many ? undefined : String(d.trades),
        tone: d.trades === max && max > 0 ? 'highlight' : 'base',
      })),
      axis: many
        ? [
            axisDay(days[0]?.day),
            axisDay(days[Math.floor(days.length / 2)]?.day),
            axisDay(days.at(-1)?.day),
          ]
        : undefined,
    });
  }
  if (o.sections.includes('top')) {
    panels.push({
      kind: 'list',
      title: o.topBy === 'price' ? `Top ${noun}s` : `Latest ${noun}s`,
      rows: topTrades(entries, o.topBy, 5).map((e) => topRow(e, ctx)),
    });
  }
  spec.panels = panels;
  if (spec.tiles.length === 0 && panels.length === 0) spec.empty = 'Pick at least one section';
  return spec;
}
