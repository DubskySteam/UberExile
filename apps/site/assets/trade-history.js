// The History tab of the Trade Manager on the site: today's sales on top of an invented week.
import { SOLD_AT, WEEK } from './trade-data.js';

const EARLIER_SALES = WEEK.reduce((n, d) => n + d.sales, 0);
const MOST_SALES = Math.max(...WEEK.map((d) => d.sales));
const BAR_HEIGHT = 116;

const total = (list, currency) =>
  list.filter((s) => s.currency === currency).reduce((n, s) => n + s.amount, 0);

/** `1 div 14 c`, or a dash for nothing. */
const sum = (divine, chaos) =>
  [divine && `${divine} div`, chaos && `${chaos} c`].filter(Boolean).join(' ') || '–';

/** `sold`: today's sales, latest first. */
export function historyView(sold) {
  const divine = total(sold, 'divine');
  const chaos = total(sold, 'chaos');
  const today = { day: 'Today', sales: sold.length, divine, chaos };
  const week = [...WEEK, today];
  return {
    today: sum(divine, chaos),
    todayTitle: `Today · ${sold.length} ${sold.length === 1 ? 'trade' : 'trades'}`,
    hasSold: sold.length > 0,
    sold: sold.map((s, i) => ({
      ...s,
      // The latest sale is the latest time, however many there are.
      at: SOLD_AT[i + SOLD_AT.length - sold.length],
    })),
    divine: week.reduce((n, d) => n + d.divine, 0),
    chaos: week.reduce((n, d) => n + d.chaos, 0),
    items: EARLIER_SALES + sold.length,
    days: week.map((d) => ({
      day: d.day,
      sales: d.sales,
      earned: sum(d.divine, d.chaos),
      height: d.sales ? `${(d.sales / MOST_SALES) * BAR_HEIGHT}px` : '3px',
      kind: d.best ? 'best' : d.sales ? 'some' : 'none',
    })),
  };
}
