// Page behaviour shared by all pages: reveal on scroll, tab switchers (tools deck, credits tree),
// and the credits tree lines. Pages stay usable without JS (html.js gates the hidden states).
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function onceVisible(el, fn, threshold = 0.2) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        fn(e.target);
      }
    },
    { threshold },
  );
  io.observe(el);
}

function setupReveal() {
  for (const el of document.querySelectorAll('[data-reveal]')) {
    onceVisible(el, (t) => t.classList.add('is-in'));
  }
}

/**
 * Tablist whose tabs activate on hover, focus, click and arrow keys; optional autoplay.
 * `data-activate="click"` leaves hover out, so pointing at a tab only highlights it.
 */
function setupSwitcher(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
  let index = Math.max(
    0,
    tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'),
  );
  let timer = 0;

  const activate = (i, focus = false) => {
    index = (i + tabs.length) % tabs.length;
    tabs.forEach((t, n) => {
      const on = n === index;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panelOf(t)?.classList.toggle('is-active', on);
    });
    if (focus) tabs[index].focus();
    root.dispatchEvent(new CustomEvent('switch', { detail: tabs[index] }));
  };

  const stop = () => {
    clearInterval(timer);
    timer = 0;
    root.classList.remove('is-playing');
  };

  const restartProgress = () => {
    root.classList.remove('is-playing');
    void root.offsetWidth; // restart the CSS progress animation
    root.classList.add('is-playing');
  };

  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener('click', () => {
      stop();
      activate(i);
    });
    if (root.dataset.activate !== 'click') {
      tab.addEventListener('pointerenter', () => {
        stop();
        activate(i);
      });
    }
    tab.addEventListener('focus', () => {
      if (index !== i) activate(i);
    });
  }
  root.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    stop();
    if (e.key === 'Home') activate(0, true);
    else if (e.key === 'End') activate(tabs.length - 1, true);
    else activate(index + step, true);
  });

  // Reading a panel (or zooming its screenshot) pauses autoplay, like hovering a tab does.
  for (const panel of tabs.map(panelOf)) panel?.addEventListener('pointerenter', stop);

  activate(index);

  const every = Number(root.dataset.autoplay);
  if (!every || reducedMotion) return;
  root.style.setProperty('--autoplay', `${every}ms`);
  onceVisible(root, () => {
    restartProgress();
    timer = setInterval(() => {
      activate(index + 1);
      restartProgress();
    }, every);
  });
}

/** Credits tree: draws a line from each node to its parent, lights the path to the active node. */
function setupTree(tree) {
  const svg = tree.querySelector('svg');
  const nodes = new Map([...tree.querySelectorAll('[data-node]')].map((n) => [n.dataset.node, n]));
  const pos = (n) => {
    const s = getComputedStyle(n);
    return [Number(s.getPropertyValue('--x')), Number(s.getPropertyValue('--y'))];
  };
  const depth = (n) => (n.dataset.parent ? 1 + depth(nodes.get(n.dataset.parent)) : 0);
  const lines = new Map();
  for (const [id, n] of nodes) {
    const parent = nodes.get(n.dataset.parent);
    n.style.setProperty('--d', depth(n));
    if (!parent) continue;
    const [x1, y1] = pos(parent);
    const [x2, y2] = pos(n);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const [k, v] of Object.entries({ x1, y1, x2, y2, pathLength: 1 })) line.setAttribute(k, v);
    line.style.setProperty('--d', depth(n));
    svg.append(line);
    lines.set(id, line);
  }
  (tree.closest('[data-switcher]') ?? tree).addEventListener('switch', (e) => {
    for (const l of lines.values()) l.classList.remove('is-lit');
    for (const n of nodes.values()) n.classList.remove('is-lit');
    let n = nodes.get(e.detail.dataset.node);
    while (n) {
      n.classList.add('is-lit');
      lines.get(n.dataset.node)?.classList.add('is-lit');
      n = nodes.get(n.dataset.parent);
    }
  });
}

setupReveal();
for (const tree of document.querySelectorAll('[data-tree]')) setupTree(tree);
for (const root of document.querySelectorAll('[data-switcher]')) setupSwitcher(root);
