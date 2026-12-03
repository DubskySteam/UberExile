// The popup's listing strip: the first listings as dots on a chaos price axis with round ticks.
// Pure and overlay-safe (no market code): chaos listings go on the axis, divine listings on a stub
// of their own past a break, so one expensive listing never squashes the rest.

/** A listing's asking price as the trade site reports it. */
export interface AxisPrice {
  amount: number;
  currency: string;
}

export interface AxisDot {
  /** 0..1 along the chaos axis. */
  at: number;
  /** 0 = on the axis; equal prices stack upwards. */
  stack: number;
  chaos: number;
  cheapest: boolean;
}

export interface ListingAxis {
  ticks: { value: number; at: number }[];
  dots: AxisDot[];
  /** null without chaos listings or when the median lies outside the chaos range. */
  median: { value: number; at: number } | null;
  /** Listings priced in divine (on the stub), stacked like the dots. */
  divine: { amount: number; stack: number }[];
  /** Listings in other currencies, not drawn. */
  other: number;
}

const STEPS = [
  0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000,
  5000,
];
/** Tick values are multiples of the step; this drops floating-point dust (0.30000000000000004). */
const clean = (v: number) => Number(v.toFixed(6));
/** Dots closer than this share of the axis are drawn as one stack. */
const SAME_SPOT = 0.02;

/**
 * The smallest round step whose rounded-out range from `first` to `last` has at most 4
 * intervals. Steps start at a tenth of the top price's magnitude (a whole one for a single
 * price), so 28–60 c gets whole chaos and 0.05–0.4 c gets hundredths.
 */
function niceRange(first: number, last: number): { lo: number; hi: number; step: number } {
  const range = (step: number) => {
    const lo = clean(Math.floor(clean(first / step)) * step);
    return { lo, hi: clean(Math.max(Math.ceil(clean(last / step)) * step, lo + step)), step };
  };
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(last, 0.01)));
  const smallest = first === last ? magnitude : magnitude / 10;
  for (const step of STEPS) {
    if (step < smallest - 1e-9) continue;
    const r = range(step);
    if ((r.hi - r.lo) / step <= 4) return r;
  }
  return range(10 ** Math.ceil(Math.log10(Math.max(last - first, 1) / 2)));
}

/**
 * Lays out the first listings. `medianChaos` is the trade summary's; `rates` (chaos per unit by
 * trade currency id) put listings in other currencies (an Orb of Alchemy) on the chaos axis.
 */
export function listingAxis(
  prices: readonly AxisPrice[],
  medianChaos: number | null,
  rates: Readonly<Record<string, number>> = {},
): ListingAxis {
  const toChaos = (p: AxisPrice): number | null => {
    if (!Number.isFinite(p.amount) || p.amount < 0 || p.currency === 'divine') return null;
    if (p.currency === 'chaos') return p.amount;
    const rate = rates[p.currency];
    return rate ? p.amount * rate : null;
  };
  const chaos = prices
    .map(toChaos)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const divineAmounts = prices
    .filter((p) => p.currency === 'divine' && Number.isFinite(p.amount) && p.amount > 0)
    .map((p) => p.amount)
    .sort((a, b) => a - b);
  const other = prices.length - chaos.length - divineAmounts.length;
  const divine = stackEqual(divineAmounts).map(({ value, stack }) => ({ amount: value, stack }));

  const first = chaos[0];
  const last = chaos.at(-1);
  if (first === undefined || last === undefined)
    return { ticks: [], dots: [], median: null, divine, other };

  const { lo, hi, step } = niceRange(first, last);
  const at = (v: number) => (v - lo) / (hi - lo);

  const ticks: ListingAxis['ticks'] = [];
  for (let i = 0; lo + i * step <= hi + step / 2; i++) {
    const v = clean(lo + i * step);
    ticks.push({ value: v, at: at(v) });
  }

  const dots: AxisDot[] = [];
  let prev: AxisDot | null = null;
  for (const [i, v] of chaos.entries()) {
    const pos = at(v);
    const stack: number = prev && pos - prev.at < SAME_SPOT ? prev.stack + 1 : 0;
    const dot: AxisDot = {
      at: stack > 0 && prev ? prev.at : pos,
      stack,
      chaos: v,
      cheapest: i === 0,
    };
    dots.push(dot);
    prev = dot;
  }

  const median =
    medianChaos !== null && medianChaos >= lo && medianChaos <= hi
      ? { value: medianChaos, at: at(medianChaos) }
      : null;
  return { ticks, dots, median, divine, other };
}

function stackEqual(sorted: readonly number[]): { value: number; stack: number }[] {
  return sorted.map((value, i) => {
    let stack = 0;
    while (i - stack - 1 >= 0 && sorted[i - stack - 1] === value) stack += 1;
    return { value, stack };
  });
}
