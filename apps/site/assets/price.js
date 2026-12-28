// The price check on the home page: put a price on a sample ring, check it, then untick mods and
// watch what each was worth. trade.js and in-game.js show the same ring from the same state.
import { DIVINE_IN_CHAOS, RESULTS, RING } from './price-data.js';
import { mount, store } from './view.js';

/** The price line ends here; dearer listings sit on the divine part. */
const LINE_MAX = 60;
const DEFAULT = RING.map((mod) => mod.ticked);

export const price = store({ mine: 10, checked: false, ticked: DEFAULT });

/** What the trade search finds with the ticked mods. */
export function searchResult({ ticked }) {
  const mask = ticked.reduce((bits, on, i) => (on ? bits | (1 << i) : bits), 0);
  const { total, median, chaos, divine = [] } = RESULTS[mask];
  return { total, median, chaos, divine, min: chaos[0] ?? divine[0] * DIVINE_IN_CHAOS };
}

/** The ring's mods as tick boxes. */
export const tickRows = ({ ticked }) =>
  RING.map((mod, i) => ({
    text: mod.text,
    tag: mod.tag,
    min: `≥${mod.min}`,
    on: ticked[i],
    toggle: () => price.set({ ticked: price.state.ticked.map((on, k) => (k === i ? !on : on)) }),
  }));

/** Listings with the same price are stacked: [28, 35, 35] is in rows 0, 0 and 1. */
export const stacked = (prices) =>
  prices.map((p, i) => ({ price: p, row: prices.slice(0, i).filter((q) => q === p).length }));

const list = (words) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** One sentence on where your price stands, or on what the unticked mods were worth. */
function verdict({ mine, ticked }, result) {
  const { min, total, chaos } = result;
  const asked = RING.filter((_, i) => ticked[i]);
  const dropped = RING.filter((_, i) => DEFAULT[i] && !ticked[i]);
  const extra = RING.some((_, i) => ticked[i] && !DEFAULT[i]);
  if (!extra && dropped.length === 0) {
    if (mine < min) return `At ${mine} c you are ${min - mine} c under the cheapest one for sale.`;
    if (mine === min) return 'Same as the cheapest one for sale. It should go fast.';
    const cheaper = chaos.filter((c) => c < mine).length;
    return cheaper === 1
      ? 'Only one ring like it is cheaper than yours.'
      : `${cheaper} rings like it are cheaper than yours.`;
  }
  if (asked.length === 0) return `Any rare ring at all. They start at ${min} c.`;
  if (extra && dropped.length === 0)
    return `Ask for the fire and cold too, and only ${total} rings are left.`;
  if (dropped.length === 1 && !extra)
    return `Leave out the ${dropped[0].short} and it starts at ${min} c.`;
  return `With only ${list(asked.map((mod) => mod.short))}, it starts at ${min} c.`;
}

/** Ten dots on the line; the ones a search doesn't fill stay hidden at the end of it. */
function dots(result, checked) {
  const found = [
    ...stacked(result.chaos).map((d) => ({ ...d, kind: 'chaos', at: d.price / LINE_MAX })),
    ...stacked(result.divine).map((d) => ({ ...d, kind: d.price === 1 ? 'divine' : 'more' })),
  ];
  return Array.from({ length: 10 }, (_, i) => ({
    kind: found[i]?.kind ?? 'divine',
    shown: checked && i < found.length,
    at: found[i]?.at ?? null,
    row: found[i]?.row ?? 0,
    nth: i,
  }));
}

function priceView(state) {
  const { mine, checked, ticked } = state;
  const result = searchResult(state);
  const first = ticked.every((on, i) => on === DEFAULT[i]);
  const matches = result.total === 1 ? 'match' : 'matches';
  return {
    checked,
    unchecked: !checked,
    hint: checked
      ? 'Now untick a mod and watch what it was worth.'
      : 'Drag your price along the line, then check it. In the game you point at the ring and press Alt F.',
    big: checked ? result.min : mine,
    caption: checked
      ? `Cheapest of ${result.total} ${matches}, median ${result.median} c.`
      : 'Your price, before you look.',
    check: () => price.set({ checked: true }),
    keys: (event) => {
      if (!event.altKey || event.key.toLowerCase() !== 'f') return;
      event.preventDefault();
      price.set({ checked: true });
    },
    ticks: tickRows(state),
    verdict: verdict(state, result),
    settled: first && mine === result.min,
    fixLabel: first ? `Ask ${result.min} c instead` : 'Back to the first search',
    fix: () => price.set(first ? { mine: result.min } : { ticked: DEFAULT }),
    median: result.median,
    medianAt: Math.min(1, result.median / LINE_MAX),
    medianShown: checked && result.median <= LINE_MAX,
    dots: dots(result, checked),
    mine,
    mineAt: mine / LINE_MAX,
    drag: (event) => price.set({ mine: Number(event.target.value) }),
  };
}

mount(document.getElementById('price'), priceView, price);
