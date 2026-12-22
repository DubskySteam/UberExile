// The one line of the detail's answer card. Rares: whether the cheapest listings are old enough
// to be gone (greyed in the listings), else how far the cheapest sits under the median. Priced
// items: where the price sits in the history the chart shows. Pure: no request.
import { listingChaos, type TradeListing } from '@uberexile/domain/market';
import { formatChaos } from './format';

/** A listing this old is greyed and may be sold already. */
export const STALE_DAYS = 4;
const DAY_MS = 86_400_000;

export const isStale = (indexed: string, now: number): boolean =>
  now - Date.parse(indexed) >= STALE_DAYS * DAY_MS;

const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const count = (n: number) => WORDS[n] ?? String(n);

interface TradeView {
  listings: readonly TradeListing[];
  summary: { minChaos: number | null; medianChaos: number | null };
  rates?: Readonly<Record<string, number>>;
  divineChaos?: number | null;
}

const priceLabel = (l: TradeListing, t: TradeView): string => {
  if (!l.price) return '–';
  const chaos = listingChaos(l.price, t.rates ?? { divine: t.divineChaos ?? 0 });
  return l.price.currency === 'chaos' || chaos === null
    ? `${l.price.amount} ${l.price.currency === 'chaos' ? 'c' : l.price.currency}`
    : `${formatChaos(chaos)} c`;
};

export function rareInsight(t: TradeView, now: number): string | null {
  const priced = t.listings.filter((l) => l.price);
  let stale = 0;
  while (stale < priced.length && isStale(priced[stale]?.indexed ?? '', now)) stale++;
  if (stale > 0) {
    const ages = priced.slice(0, stale).map((l) => now - Date.parse(l.indexed));
    const days = Math.floor(Math.min(...ages) / DAY_MS);
    const fresh = priced[stale];
    if (!fresh) {
      return stale === 1
        ? `The only listing is ${days} days old and may be gone.`
        : `All ${stale} first listings are ${days} days old or more and may be gone.`;
    }
    const lead =
      stale === 1
        ? `The cheapest is ${days} days old`
        : `The ${count(stale)} cheapest are ${days} days old or more`;
    return `${lead} and may be gone. The first fresh listing is ${priceLabel(fresh, t)}.`;
  }
  const { minChaos, medianChaos } = t.summary;
  if (minChaos !== null && medianChaos !== null && medianChaos > minChaos) {
    const under = Math.round((1 - minChaos / medianChaos) * 100);
    if (under >= 5)
      return `The cheapest is ${under}% under the median of the first ${priced.length}.`;
  }
  return null;
}

/** Where the last point sits in the series the chart shows (`days` long). */
export function trendInsight(points: readonly { chaos: number }[], days: number): string | null {
  const last = points.at(-1)?.chaos;
  if (last === undefined || points.length < 3) return null;
  const values = points.map((p) => p.chaos);
  const high = Math.max(...values);
  const low = Math.min(...values);
  if (high === low) return `Steady at ${formatChaos(last)} c for ${days} days.`;
  if (last >= high) return `At its highest in ${days} days.`;
  if (last <= low) return `At its lowest in ${days} days.`;
  const under = Math.round((1 - last / high) * 100);
  return under >= 5
    ? `${under}% under its ${days}-day high of ${formatChaos(high)} c.`
    : `Close to its ${days}-day high of ${formatChaos(high)} c.`;
}
