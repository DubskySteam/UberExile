// Credits constellation, shown on wide screens with JS (narrow screens and no-JS get the list).
// Behind the nodes: a fixed starfield and two orbit rings around the keystone. Each node is linked
// to its parent; choosing a credit allocates its path the way the passive tree does, lighting the
// links from the keystone outwards, and pointing at a node previews its path. The tablist itself
// (selection, keys, autoplay) is ui.js; credits-sky.css does all the motion.
const tree = document.querySelector('[data-tree]');
const SVG = 'http://www.w3.org/2000/svg';
const STARS = 160;
const ORBITS = [238, 430];

function draw(name, attrs, parent) {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.append(el);
  return el;
}

/** Seeded, so the sky is the same on every visit. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function sky(svg, [cx, cy]) {
  const g = draw('g', { class: 'sky' }, svg);
  for (const r of ORBITS) draw('circle', { class: 'orbit', cx, cy, r }, g);
  const rand = seeded(11);
  for (let i = 0; i < STARS; i++) {
    const star = draw(
      'circle',
      {
        class: 'star',
        cx: (rand() * 1000).toFixed(1),
        cy: (rand() * 740).toFixed(1),
        r: (0.8 + rand() ** 3 * 2).toFixed(2),
      },
      g,
    );
    star.style.setProperty('--o', (0.2 + rand() * 0.6).toFixed(2));
    if (rand() < 0.3) {
      star.classList.add('twinkle');
      star.style.setProperty('--tw', `${(rand() * 6).toFixed(2)}s`);
    }
  }
}

function setup() {
  const svg = tree.querySelector('svg');
  const nodes = new Map([...tree.querySelectorAll('[data-node]')].map((n) => [n.dataset.node, n]));
  const pos = (n) => {
    const s = getComputedStyle(n);
    return [Number(s.getPropertyValue('--x')), Number(s.getPropertyValue('--y'))];
  };
  const depth = (n) => (n.dataset.parent ? 1 + depth(nodes.get(n.dataset.parent)) : 0);

  sky(svg, pos(tree.querySelector('.keystone')));

  // One group per link: the dim wire, the lit flow drawn over it, and a pulse running along it.
  const links = new Map();
  for (const [id, n] of nodes) {
    n.style.setProperty('--d', depth(n));
    const parent = nodes.get(n.dataset.parent);
    if (!parent) continue;
    const [x1, y1] = pos(parent);
    const [x2, y2] = pos(n);
    const g = draw('g', { class: 'link' }, svg);
    g.style.setProperty('--d', depth(n));
    for (const part of ['wire', 'flow', 'pulse']) {
      draw('line', { class: part, x1, y1, x2, y2, pathLength: 1 }, g);
    }
    links.set(id, g);
  }

  /** Marks the path from the keystone to `id` with `cls` (and clears it everywhere else). */
  const mark = (cls, id) => {
    const on = new Set();
    for (let n = nodes.get(id); n; n = nodes.get(n.dataset.parent)) on.add(n.dataset.node);
    for (const [key, n] of nodes) n.classList.toggle(cls, on.has(key));
    for (const [key, g] of links) g.classList.toggle(cls, on.has(key));
  };

  const constellation = tree.closest('[data-switcher]') ?? tree;
  const selected = tree.querySelector('[aria-selected="true"]');
  if (selected) mark('is-lit', selected.dataset.node);
  constellation.addEventListener('switch', (e) => {
    // The first path is drawn after the load sequence; later ones straight away.
    if (tree.classList.contains('is-in')) tree.classList.add('is-settled');
    mark('is-lit', e.detail.dataset.node);
  });

  for (const button of tree.querySelectorAll('button[data-node]')) {
    button.addEventListener('pointerenter', () => mark('is-preview', button.dataset.node));
    button.addEventListener('pointerleave', () => mark('is-preview', null));
  }
}

if (tree) setup();
