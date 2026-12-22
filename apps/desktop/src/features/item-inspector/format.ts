// Display helpers for prices (shared by the popup and the page).

/** Chaos: whole numbers from 10 up, one decimal below, two below 1. */
export function formatChaos(n: number): string {
  if (n >= 10) return Math.round(n).toLocaleString('en-US');
  if (n >= 1) return n.toFixed(1).replace(/\.0$/, '');
  return n.toFixed(2);
}

/** Divine: two decimals below 10, one below 100, whole above. */
export function formatDivine(n: number): string {
  if (n >= 100) return Math.round(n).toLocaleString('en-US');
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

/** Change from the first to the last point, in percent; null with fewer than two usable points. */
export function changePercent(points: readonly { chaos: number }[]): number | null {
  const first = points[0]?.chaos;
  const last = points.at(-1)?.chaos;
  if (points.length < 2 || first === undefined || last === undefined || first <= 0) return null;
  return ((last - first) / first) * 100;
}

/**
 * The headline of a trade result: the cheapest listing in chaos, else (no rate for its currency)
 * the cheapest listing's own price ("1 alch"), else "–".
 */
export function cheapestLabel(trade: CheapestSource): string {
  const p = cheapestPrice(trade);
  return p ? `${p.amount} ${p.unit}` : '–';
}

interface CheapestSource {
  summary: { minChaos: number | null };
  listings: readonly { price: { amount: number; currency: string } | null }[];
}

/** `cheapestLabel` in parts, for a big figure with a small unit; null without a priced listing. */
export function cheapestPrice(trade: CheapestSource): { amount: string; unit: string } | null {
  if (trade.summary.minChaos !== null)
    return { amount: formatChaos(trade.summary.minChaos), unit: 'c' };
  const first = trade.listings.find((l) => l.price)?.price;
  return first ? { amount: String(first.amount), unit: first.currency } : null;
}

/**
 * The cheapest listing's own price ("2 alt") when it is not asked in chaos or divine, so the
 * converted headline can be checked against the trade site; null otherwise.
 */
export function cheapestNative(trade: {
  listings: readonly { price: { amount: number; currency: string } | null }[];
  rates?: Readonly<Record<string, number>>;
}): string | null {
  let best: { amount: number; currency: string; chaos: number } | null = null;
  for (const { price } of trade.listings) {
    if (!price) continue;
    const rate = price.currency === 'chaos' ? 1 : trade.rates?.[price.currency];
    if (!rate) continue;
    const chaos = price.amount * rate;
    if (!best || chaos < best.chaos) best = { ...price, chaos };
  }
  return best && best.currency !== 'chaos' && best.currency !== 'divine'
    ? `${best.amount} ${best.currency}`
    : null;
}
