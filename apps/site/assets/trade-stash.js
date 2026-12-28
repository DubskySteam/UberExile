// The stash tab behind the lit cell in the Trade Manager: simple drawings, no game art. Every item
// is a shape in its rarity colour (trade-stash.css); the three that are for sale leave once sold.
import { trades } from './trade.js';
import { SALES } from './trade-data.js';

const CELL = 40;

/** name: [cells wide, cells high, drawing]. */
const SHAPES = {
  ring: [
    1,
    1,
    '<circle cx="20" cy="24" r="9.5" class="line" stroke-width="4.5" /><path d="M20 4l7 7-7 7-7-7z" class="fill" />',
  ],
  amulet: [
    1,
    1,
    '<path d="M8 6c0 13 6 17 12 17s12-4 12-17" class="line" stroke-width="3" /><circle cx="20" cy="28" r="7" class="fill" />',
  ],
  orb: [
    1,
    1,
    '<circle cx="20" cy="20" r="13" class="fill" /><path d="M12 18a9 9 0 0 1 8-7" class="mark" stroke-width="2.5" />',
  ],
  gem: [
    1,
    1,
    '<path d="M20 5l12 9-4 17-8 5-8-5-4-17z" class="fill" /><path d="M8 14h24M20 5v31" class="mark" stroke-width="2" />',
  ],
  jewel: [
    1,
    1,
    '<path d="M20 4l10 16-10 16-10-16z" class="fill" /><path d="M10 20h20" class="mark" stroke-width="2" />',
  ],
  map: [
    1,
    1,
    '<path d="M7 10l9-3 9 3 8-3v23l-8 3-9-3-9 3z" class="fill" /><path d="M16 7v23M25 10v23" class="mark" stroke-width="2" />',
  ],
  flask: [
    1,
    2,
    '<path d="M15 12h10v12c6 4 8 10 8 18 0 14-4 24-13 24S7 56 7 42c0-8 2-14 8-18z" class="fill" /><path d="M12 9h16" class="line" stroke-width="5" /><path d="M9 42h22" class="mark" stroke-width="2.5" />',
  ],
  belt: [
    2,
    1,
    '<path d="M5 13h70v14H5z" class="fill" /><rect x="30" y="8.5" width="20" height="23" rx="3" class="hole" stroke-width="3.5" />',
  ],
  helmet: [
    2,
    2,
    '<path d="M14 66V38c0-18 12-27 26-27s26 9 26 27v28l-14 5V48H28v23z" class="fill" /><path d="M40 13v24" class="mark" stroke-width="3" />',
  ],
  gloves: [
    2,
    2,
    '<path d="M8 68l3-22-4-18c-1-5 5-6 6-2l3 10-1-20c0-5 7-5 7 0l1 18 2-15c1-5 7-4 7 1l-2 20c0 10-2 16-1 28z" class="fill" /><path d="M72 68l-3-22 4-18c1-5-5-6-6-2l-3 10 1-20c0-5-7-5-7 0l-1 18-2-15c-1-5-7-4-7 1l2 20c0 10 2 16 1 28z" class="fill" /><path d="M9 60h21M50 60h21" class="mark" stroke-width="2.5" />',
  ],
  boots: [
    2,
    2,
    '<path d="M10 12h16v28c0 6 10 8 10 16v10H10zM44 12h16v28c0 6 10 8 10 16v10H44z" class="fill" /><path d="M10 24h16M44 24h16" class="mark" stroke-width="2.5" />',
  ],
  body: [
    2,
    3,
    '<path d="M26 10c4 8 24 8 28 0l18 12-6 27-6-4v64H20V45l-6 4-6-27z" class="fill" /><path d="M40 20v88M21 74h38M21 90h38" class="mark" stroke-width="2.5" />',
  ],
  shield: [
    2,
    3,
    '<path d="M40 9c10 6 20 8 30 8v41c0 24-14 40-30 52C24 98 10 82 10 58V17c10 0 20-2 30-8z" class="fill" /><path d="M40 14v92M11 52h58" class="mark" stroke-width="2.5" />',
  ],
  sword: [
    1,
    3,
    '<path d="M20 6l7 11v63H13V17zM7 82h26v7H7zM17 89h6v16h-6z" class="fill" /><path d="M20 18v58" class="mark" stroke-width="2" /><circle cx="20" cy="109" r="4.5" class="fill" />',
  ],
  bow: [
    2,
    3,
    '<path d="M26 10c36 22 36 78 0 100" class="line" stroke-width="7" /><path d="M26 10v100" class="line" stroke-width="1.5" />',
  ],
  staff: [
    2,
    4,
    '<path d="M40 38v112" class="line" stroke-width="7" /><path d="M40 8l13 16-13 16-13-16z" class="fill" /><path d="M27 24h26" class="mark" stroke-width="2.5" />',
  ],
};

/** The rest of the tab: shape, column, row, rarity. */
const ITEMS = [
  ['body', 0, 0, 'rare'],
  ['sword', 2, 0, 'unique'],
  ['shield', 3, 0, 'magic'],
  ['helmet', 5, 0, 'magic'],
  ['orb', 7, 0, 'currency'],
  ['orb', 8, 0, 'currency'],
  ['staff', 9, 0, 'rare'],
  ['flask', 11, 0, 'magic'],
  ['flask', 11, 2, 'unique'],
  ['belt', 0, 3, 'rare'],
  ['amulet', 2, 3, 'rare'],
  ['ring', 3, 3, 'magic'],
  ['boots', 5, 2, 'rare'],
  ['gloves', 0, 4, 'magic'],
  ['bow', 2, 4, 'rare'],
  ['jewel', 4, 4, 'magic'],
  ['gem', 5, 4, 'gem'],
  ['gem', 6, 4, 'gem'],
  ['body', 7, 4, 'magic'],
  ['helmet', 9, 4, 'unique'],
  ['orb', 11, 4, 'currency'],
  ['orb', 11, 5, 'currency'],
  ['map', 4, 5, 'rare'],
  ['map', 5, 5, 'rare'],
  ['map', 6, 5, 'normal'],
  ['belt', 0, 6, 'unique'],
  ['map', 4, 6, 'rare'],
  ['map', 5, 6, 'normal'],
  ['boots', 9, 6, 'magic'],
  ['flask', 11, 6, 'magic'],
  ['ring', 0, 7, 'rare'],
  ['amulet', 1, 7, 'magic'],
  ['ring', 2, 7, 'unique'],
  ['sword', 3, 7, 'magic'],
  ['shield', 4, 7, 'rare'],
  ['gloves', 7, 7, 'rare'],
  ['jewel', 6, 8, 'unique'],
  ['body', 9, 8, 'unique'],
  ['flask', 11, 8, 'unique'],
  ['boots', 7, 9, 'unique'],
  ['orb', 6, 9, 'currency'],
  ['gem', 0, 10, 'gem'],
  ['gem', 0, 11, 'gem'],
  ['belt', 4, 10, 'magic'],
  ['jewel', 6, 11, 'rare'],
  ['orb', 11, 11, 'currency'],
  ['orb', 10, 11, 'currency'],
];

const FOR_SALE = [
  ['ring', 'rare'],
  ['body', 'unique'],
  ['helmet', 'unique'],
];

function draw([shape, column, row, rarity], sale) {
  const [wide, high, drawing] = SHAPES[shape];
  const box = `<rect width="${wide * CELL - 2}" height="${high * CELL - 2}" x="1" y="1" />`;
  const mark = sale === undefined ? '' : ` data-sale="${sale}"`;
  return `<g transform="translate(${column * CELL} ${row * CELL})" data-rarity="${rarity}"${mark}>${box}${drawing}</g>`;
}

const items = [
  ...ITEMS.map((item) => draw(item)),
  ...FOR_SALE.map(([shape, rarity], i) =>
    draw([shape, SALES[i].left - 1, SALES[i].top - 1, rarity], i),
  ),
].join('');

for (const group of document.querySelectorAll('.stash-items')) {
  group.innerHTML = items;
  const update = () => {
    for (const item of group.querySelectorAll('[data-sale]'))
      item.classList.toggle('is-sold', trades.state.stage[item.dataset.sale] === 'sold');
  };
  trades.onChange(update);
  update();
}
