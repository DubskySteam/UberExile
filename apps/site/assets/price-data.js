// The sample ring and an invented market for it. Every search result here was worked out with the
// app's own trade search rows and listing summary; no price on the site is a real one.
export const DIVINE_IN_CHAOS = 180;

/** The ring's mods as trade search rows; `ticked` is what the app picks on its own. */
export const RING = [
  {
    text: '+14% to Fire and Cold Resistances',
    short: 'fire and cold resistance',
    tag: 'implicit',
    min: 11,
    ticked: false,
  },
  { text: '+64 to maximum Life', short: 'life', tag: 'T3', min: 51, ticked: true },
  {
    text: 'Adds 3 to 10 Physical Damage to Attacks',
    short: 'physical damage',
    tag: 'T6',
    min: 5.2,
    ticked: true,
  },
  {
    text: '+12% to all Elemental Resistances',
    short: 'all resistances',
    tag: 'T5',
    min: 9,
    ticked: true,
  },
  {
    text: '+28% to Lightning Resistance',
    short: 'lightning resistance',
    tag: 'crafted',
    min: 22,
    ticked: true,
  },
];

/**
 * What the search finds for each combination of ticked mods. The index is a bit mask: bit 0 is the
 * first mod. `chaos` and `divine` are the first ten listings, cheapest first.
 */
export const RESULTS = [
  { total: 207, median: 1, chaos: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { total: 103, median: 2, chaos: [1, 1, 1, 1, 2, 2, 2, 2, 2, 3] },
  { total: 111, median: 4, chaos: [3, 3, 4, 4, 4, 4, 4, 4, 5, 5] },
  { total: 55, median: 6, chaos: [4, 4, 5, 5, 6, 6, 7, 7, 7, 8] },
  { total: 103, median: 2, chaos: [1, 1, 1, 1, 2, 2, 2, 2, 2, 3] },
  { total: 51, median: 3, chaos: [2, 2, 3, 3, 3, 3, 3, 4, 4, 5] },
  { total: 55, median: 6, chaos: [4, 4, 5, 5, 6, 6, 7, 7, 8, 8] },
  { total: 27, median: 10, chaos: [6, 7, 8, 8, 9, 11, 13, 13, 15, 16] },
  { total: 103, median: 5, chaos: [4, 4, 4, 4, 5, 5, 5, 5, 5, 6] },
  { total: 51, median: 7.5, chaos: [6, 6, 7, 7, 7, 8, 8, 8, 8, 8] },
  { total: 47, median: 19, chaos: [14, 16, 17, 18, 18, 19, 20, 22, 22, 22] },
  { total: 23, median: 27, chaos: [20, 22, 24, 26, 26, 27, 31, 31, 31, 31] },
  { total: 51, median: 6, chaos: [4, 4, 5, 5, 6, 6, 6, 7, 7, 7] },
  { total: 25, median: 8.5, chaos: [6, 7, 8, 8, 8, 9, 9, 10, 10, 11] },
  { total: 23, median: 25, chaos: [17, 19, 22, 22, 24, 26, 27, 28, 30, 31] },
  { total: 11, median: 40, chaos: [24, 27, 31, 31, 37, 43, 45, 60], divine: [1, 1] },
  { total: 103, median: 2, chaos: [1, 1, 1, 1, 2, 2, 2, 2, 2, 3] },
  { total: 51, median: 3, chaos: [2, 2, 3, 3, 3, 3, 3, 4, 4, 5] },
  { total: 55, median: 7.5, chaos: [5, 6, 7, 7, 7, 8, 8, 9, 9, 9] },
  { total: 27, median: 12, chaos: [7, 8, 9, 9, 11, 13, 13, 15, 15, 17] },
  { total: 51, median: 3, chaos: [2, 2, 3, 3, 3, 3, 3, 4, 4, 5] },
  { total: 25, median: 6.5, chaos: [3, 3, 4, 4, 5, 8, 9, 10, 10, 12] },
  { total: 27, median: 14, chaos: [9, 10, 12, 12, 13, 14, 15, 16, 17, 17] },
  { total: 13, median: 22, chaos: [13, 15, 17, 17, 20, 23, 29, 35, 45, 60] },
  { total: 51, median: 7, chaos: [5, 6, 6, 7, 7, 7, 7, 8, 8, 8] },
  { total: 25, median: 9, chaos: [7, 8, 8, 9, 9, 9, 10, 10, 11, 12] },
  { total: 23, median: 30, chaos: [22, 25, 28, 29, 29, 30, 31, 34, 35, 35] },
  { total: 11, median: 47, chaos: [31, 35, 40, 40, 45, 48, 56, 60], divine: [1, 1] },
  { total: 25, median: 8.5, chaos: [6, 7, 8, 8, 8, 9, 9, 10, 10, 11] },
  { total: 12, median: 13, chaos: [8, 9, 10, 10, 12, 14, 18, 45, 60], divine: [1] },
  { total: 11, median: 43, chaos: [28, 30, 35, 35, 40, 45, 50, 60], divine: [1, 1] },
  { total: 5, median: 180, chaos: [45, 60], divine: [1, 1, 2] },
];
