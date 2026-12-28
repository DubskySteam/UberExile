// Three invented buyers for the Trade Manager on the site, and the week before them.

/** `price: null` is the ring from the price check: it sells for the price you put on it. */
export const SALES = [
  {
    who: 'MapRunner',
    item: 'Gale Loop Two-Stone Ring',
    left: 5,
    top: 4,
    price: null,
    clock: '0:12',
    ago: 'now',
    known: 'Bought from you 5 times before, last on Dec 20.',
  },
  {
    who: 'GuildBuyer',
    item: "Kaom's Heart Glorious Plate",
    left: 8,
    top: 2,
    price: '1 divine',
    clock: '1:35',
    ago: '1m ago',
    known: 'First trade with GuildBuyer.',
  },
  {
    who: 'QuietBuyer',
    item: 'Goldrim Leather Cap',
    left: 2,
    top: 9,
    price: '3 chaos',
    clock: '4:02',
    ago: '4m ago',
    known: 'Bought from you once before, last on Dec 23.',
  },
];

/** When today's sales happened, latest first. */
export const SOLD_AT = ['7:31 PM', '7:29 PM', '7:26 PM'];

/** The six days before today. Tuesday is the best one. */
export const WEEK = [
  { day: 'Mon', sales: 1, divine: 0, chaos: 10 },
  { day: 'Tue', sales: 5, divine: 2, chaos: 20, best: true },
  { day: 'Wed', sales: 2, divine: 1, chaos: 6 },
  { day: 'Thu', sales: 0, divine: 0, chaos: 0 },
  { day: 'Fri', sales: 1, divine: 0, chaos: 4 },
  { day: 'Sat', sales: 3, divine: 1, chaos: 14 },
];
