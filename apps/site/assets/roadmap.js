// Roadmap: the stops in the page, oldest first, are the only copy of the data. Without JS they are
// a list of cards. With JS they become one path in rows (seven on a wide screen, down to one on a
// phone; the CSS sets --per-row), with an arrow between stops and at every turn, and the picked
// stop's card beside it. The latest release (data-current) starts picked, or the stop named in the
// URL hash (roadmap.html#v0100). Arrow keys and Older / Newer step through the stops; a tool chip,
// or a tool in a card, lights every stop that touched that tool.
const root = document.querySelector('[data-roadmap]');
const timeline = root?.querySelector('[data-timeline]');

// Chip order; a tool shows only when a stop names it.
const TOOL_ORDER = [
  'inspector',
  'trade',
  'dashboard',
  'overlays',
  'hotkeys',
  'export',
  'presence',
  'stash',
  'regex',
  'sockets',
];
const ARROW = ['M1 6h19', 'M16 1.5 21 6l-5 4.5']; // the line (dashed into the plans), the head

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function arrow() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 22 12');
  for (const d of ARROW) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function readStops() {
  const stops = [...timeline.querySelectorAll('.stop')];
  const here = Math.max(
    0,
    stops.findIndex((s) => 'current' in s.dataset),
  );
  return stops.map((stop, i) => {
    const ver = stop.querySelector('.ver')?.textContent ?? '';
    const planned = stop.dataset.status !== 'shipped';
    return {
      stop,
      ver,
      planned,
      blocked: stop.dataset.status === 'blocked',
      // Fix releases (x.y.z with z > 0) are drawn smaller than the versions they fix.
      fix: /^\d+\.\d+\.[1-9]/.test(ver),
      start: i === 0,
      here: i === here,
      when: stop.querySelector('.when').textContent.trim(),
      title: stop.querySelector('h2').textContent.trim(),
      tools: stop.dataset.tools.split(' ').filter(Boolean),
    };
  });
}

function setup() {
  const stops = readStops();
  const here = stops.findIndex((s) => s.here);
  const toolNames = {};
  for (const li of timeline.querySelectorAll('.tools li')) {
    toolNames[li.dataset.tool] = li.querySelector('span').textContent;
  }
  const narrow = matchMedia('(max-width: 68.75rem)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let index = here;
  let tool = '';

  // One button per stop on the path.
  const snake = el('div', 'snake');
  snake.setAttribute('role', 'tablist');
  snake.setAttribute('aria-label', 'Roadmap stops, oldest first');
  const tabs = stops.map((s, i) => {
    const flag = s.start ? 'Start' : s.here ? 'You are here' : '';
    let top = s.ver;
    if (s.planned) top = s.ver ? `${s.ver} · ${s.when}` : s.when;
    else if (s.fix && !flag) top = `${s.ver} · fix`;
    const foot = s.planned
      ? s.tools.map((t) => toolNames[t]).join(', ') || 'The whole app'
      : s.when;
    const tab = el(
      'button',
      'st',
      el('span', 'node'),
      ...(flag ? [el('span', 'flag', flag)] : []),
      el('span', 'top', top),
      el('span', 'nm', s.title),
      el('span', 'tl', foot),
    );
    tab.type = 'button';
    tab.id = `tab-${s.stop.id}`;
    tab.ariaLabel = [s.ver, s.title, s.planned && s.when].filter(Boolean).join(' ');
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', s.stop.id);
    for (const [cls, on] of Object.entries({
      'is-fix': s.fix,
      'is-planned': s.planned,
      'is-blocked': s.blocked,
      'is-start': s.start,
      'is-here': s.here,
    })) {
      tab.classList.toggle(cls, on);
    }
    tab.addEventListener('click', () => pick(i, { scroll: true }));
    s.stop.setAttribute('role', 'tabpanel');
    s.stop.setAttribute('aria-labelledby', tab.id);
    return tab;
  });
  snake.append(...tabs);

  // Rows of --per-row stops, every other row right to left, arrows in the gaps between them.
  let perRow = 0;
  const layout = () => {
    const per = Number.parseInt(getComputedStyle(snake).getPropertyValue('--per-row'), 10) || 1;
    if (per === perRow) return;
    perRow = per;
    const place = (i) => {
      const r = Math.floor(i / per);
      const p = i % per;
      const s = r % 2 === 0 ? p : per - 1 - p;
      return { r, s, row: 2 * r + 1, col: 2 * s + 1 };
    };
    const rows = Math.ceil(stops.length / per);
    // repeat(0, …) is not valid CSS: one stop per row, or one row, has no gaps to repeat.
    snake.style.gridTemplateColumns =
      per > 1 ? `repeat(${per - 1}, minmax(0, 1fr) 22px) minmax(0, 1fr)` : 'minmax(0, 1fr)';
    snake.style.gridTemplateRows = rows > 1 ? `repeat(${rows - 1}, auto 26px) auto` : 'auto';
    for (const cn of snake.querySelectorAll('.cn')) cn.remove();
    tabs.forEach((tab, i) => {
      const a = place(i);
      tab.style.gridArea = `${a.row} / ${a.col}`;
      if (i === stops.length - 1) return;
      const b = place(i + 1);
      const dir = a.r !== b.r ? 'down' : b.s > a.s ? 'right' : 'left';
      const cn = el('span', `cn ${dir}`, arrow());
      cn.ariaHidden = 'true';
      cn.classList.toggle('is-planned', stops[i + 1].planned);
      cn.classList.toggle('is-blocked', stops[i + 1].blocked);
      cn.style.gridArea =
        dir === 'down' ? `${a.row + 1} / ${a.col}` : `${a.row} / ${Math.min(a.s, b.s) * 2 + 2}`;
      snake.append(cn);
    });
  };

  // The path's head and legend.
  const shipped = stops.filter((s) => !s.planned);
  const lane = el(
    'p',
    'lane',
    el('span', '', 'The path'),
    el('i'),
    el('em', '', `${shipped.length} releases, ${shipped[0].ver} to ${stops[here].ver}`),
  );
  const key = el('div', 'rm-key');
  for (const [cls, label] of [
    ['', 'Release'],
    ['is-fix', 'Fix release'],
    ['is-planned', 'Planned, order may change'],
    ['is-blocked', 'Blocked'],
  ]) {
    key.append(el('span', '', el('i', `kd ${cls}`), label));
  }
  const ideas = document.querySelector('.ideas');
  if (ideas) key.append(ideas);
  const path = el('div', 'rm-path', lane, snake, key);

  // Tool chips, and a count of the stops they light.
  const chips = el('div', 'rm-tools');
  const count = el('span', 'rm-count');
  const chip = (id, label) => {
    const b = el('button', 'chip', label);
    b.type = 'button';
    b.dataset.tool = id;
    b.addEventListener('click', () => highlight(id));
    return b;
  };
  chips.append(
    chip('', 'All'),
    ...TOOL_ORDER.filter((t) => toolNames[t]).map((t) => chip(t, toolNames[t])),
    count,
  );

  // In each card: its tools light the path, and a pager steps through the stops.
  stops.forEach((s, i) => {
    for (const li of s.stop.querySelectorAll('.tools li')) {
      const btn = el('button', 'tool-btn', ...li.childNodes);
      btn.type = 'button';
      btn.dataset.tool = li.dataset.tool;
      btn.title = `Light every stop with ${toolNames[li.dataset.tool]}`;
      btn.addEventListener('click', () =>
        highlight(tool === li.dataset.tool ? '' : li.dataset.tool),
      );
      li.append(btn);
    }
    const older = el('button', 'pgb', '‹ Older');
    const newer = el('button', 'pgb', 'Newer ›');
    older.type = 'button';
    newer.type = 'button';
    older.disabled = i === 0;
    newer.disabled = i === stops.length - 1;
    older.addEventListener('click', () => pick(i - 1, { fromPager: true }));
    newer.addEventListener('click', () => pick(i + 1, { fromPager: true }));
    s.stop.querySelector('.card').append(el('div', 'pager', older, newer));
  });

  function pick(i, { fromPager = false, scroll = false, quiet = false } = {}) {
    if (i < 0 || i >= stops.length) return;
    index = i;
    stops.forEach((s, n) => {
      const on = n === i;
      s.stop.classList.toggle('is-active', on);
      s.stop.inert = !on;
      tabs[n].setAttribute('aria-selected', String(on));
      tabs[n].tabIndex = on ? 0 : -1;
    });
    if (!quiet) history.replaceState(null, '', `#${stops[i].stop.id}`);
    // Keep focus where the person is: a pager button that just became disabled hands it on.
    if (fromPager) {
      stops[i].stop.querySelector('.pager button:not(:disabled)')?.focus({ preventScroll: true });
    }
    // One column: the card sits above the path, so bring it into view.
    if (scroll && narrow.matches) {
      timeline.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    }
  }

  function highlight(id) {
    tool = id;
    stops.forEach((s, n) => {
      const has = !!id && s.tools.includes(id);
      tabs[n].classList.toggle('is-dim', !!id && !has);
      tabs[n].classList.toggle('is-lit', has);
    });
    for (const b of document.querySelectorAll('.chip, .tool-btn')) {
      b.setAttribute('aria-pressed', String(b.dataset.tool === id));
    }
    const n = stops.filter((s) => s.tools.includes(id)).length;
    count.textContent = id
      ? `${n} ${n === 1 ? 'stop touches' : 'stops touch'} ${toolNames[id]}`
      : '';
  }

  snake.addEventListener('keydown', (e) => {
    const to = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: stops.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.max(0, Math.min(stops.length - 1, to)));
    tabs[index].focus();
  });

  const latest = document.querySelector('[data-latest]');
  if (latest) latest.textContent = stops[here].ver;
  count.setAttribute('role', 'status');
  root.before(chips);
  root.prepend(path);
  root.classList.add('is-live');
  layout();
  new ResizeObserver(layout).observe(path);
  const fromHash = () => stops.findIndex((s) => `#${s.stop.id}` === location.hash);
  pick(fromHash() >= 0 ? fromHash() : here, { quiet: true });
  addEventListener('hashchange', () => {
    if (fromHash() >= 0) pick(fromHash(), { quiet: true });
  });
  highlight('');
}

if (root && timeline) setup();
