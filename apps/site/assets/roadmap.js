// Roadmap: the stops in the page (newest first) are the only copy of the data. Without JS they
// are a plain list of open cards. With JS a rail of stops is built from them, grouped into
// "Up next" and one group per year, and the picked stop fills the panel beside it. The latest
// release starts picked, or the stop named in the URL hash (roadmap.html#v050). Arrow keys step
// through the rail; a tool button in the panel highlights every stop that touched that tool.
const root = document.querySelector('[data-roadmap]');
const timeline = root?.querySelector('[data-timeline]');

if (root && timeline) {
  const stops = [...timeline.querySelectorAll('.stop')];
  const toolNames = {};
  let index = 0;
  let tool = '';

  const groupOf = (stop) => {
    if (!['shipped', 'start'].includes(stop.dataset.status)) return 'next';
    return stop.querySelector('time')?.getAttribute('datetime').slice(0, 4) ?? '';
  };
  const titleOf = (stop) => {
    const h = stop.querySelector('h2').cloneNode(true);
    for (const el of h.querySelectorAll('.ver, svg')) el.remove();
    return h.textContent.trim();
  };
  // "Dec 2026" → "Dec"; a bare year says nothing the group label doesn't.
  const monthOf = (stop) => {
    const time = stop.querySelector('time');
    return time && time.getAttribute('datetime').length > 4 ? time.textContent.split(' ')[0] : '';
  };

  const make = (tag, props = {}, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };

  // The rail.
  const rail = make('nav', { className: 'rail', ariaLabel: 'Roadmap stops' });
  const note = make('p', { className: 'rail-note', hidden: true });
  const list = make('div', { className: 'rail-list', role: 'tablist' });
  list.setAttribute('aria-orientation', 'vertical');
  list.setAttribute('aria-label', 'Roadmap stops, newest first');
  rail.append(note, list);

  const tabs = [];
  let lastGroup = null;
  for (const [i, stop] of stops.entries()) {
    const group = groupOf(stop);
    if (group !== lastGroup) {
      const label = make('p', { className: 'rail-group' }, group === 'next' ? 'Up next' : group);
      label.dataset.group = group;
      label.ariaHidden = 'true';
      list.append(label);
      lastGroup = group;
    }
    const ver = stop.querySelector('.ver')?.textContent;
    const tab = make(
      'button',
      { type: 'button', className: 'r-stop', id: `tab-${stop.id}`, role: 'tab' },
      make('span', { className: 'r-node' }),
      ...(ver ? [make('span', { className: 'r-ver' }, ver)] : []),
      make('span', { className: 'r-title' }, titleOf(stop)),
      make('span', { className: 'r-when' }, monthOf(stop)),
    );
    if (!ver) tab.querySelector('.r-title').style.gridColumn = '2 / 4';
    tab.dataset.status = stop.dataset.status;
    tab.setAttribute('aria-controls', stop.id);
    tab.classList.toggle('is-latest', 'current' in stop.dataset);
    // Fix releases (x.y.z with z > 0) sit smaller on the spine than the versions they fix.
    tab.classList.toggle('is-patch', /^\d+\.\d+\.[1-9]/.test(ver ?? ''));
    tab.addEventListener('click', () => pick(i));
    stop.setAttribute('role', 'tabpanel');
    stop.setAttribute('aria-labelledby', tab.id);
    tabs.push(tab);
    list.append(tab);
  }
  tabs[0].classList.add('is-first');
  tabs.at(-1).classList.add('is-last');
  for (const [i, el] of [...list.children].entries()) el.style.setProperty('--i', i);

  // The panel: tool buttons and a pager in each card.
  for (const [i, stop] of stops.entries()) {
    for (const li of stop.querySelectorAll('.tools li')) {
      const name = li.querySelector('span').textContent;
      toolNames[li.dataset.tool] = name;
      const btn = make('button', { type: 'button', className: 'tool-btn' }, ...li.childNodes);
      btn.dataset.tool = li.dataset.tool;
      btn.title = `Highlight every stop with ${name}`;
      btn.addEventListener('click', () =>
        highlight(tool === li.dataset.tool ? '' : li.dataset.tool),
      );
      li.append(btn);
    }
    const older = make('button', { type: 'button', disabled: i === stops.length - 1 }, '‹ Older');
    const newer = make('button', { type: 'button', disabled: i === 0 }, 'Newer ›');
    older.addEventListener('click', () => pick(i + 1, true));
    newer.addEventListener('click', () => pick(i - 1, true));
    stop
      .querySelector('.card')
      .append(
        make(
          'div',
          { className: 'pager' },
          make('span', { className: 'count' }, `${i + 1} of ${stops.length}`),
          older,
          newer,
        ),
      );
  }

  function pick(i, fromPager = false, quiet = false) {
    if (i < 0 || i >= stops.length) return;
    root.style.setProperty('--dir', i > index ? '-1' : '1');
    index = i;
    stops.forEach((stop, n) => {
      const on = n === i;
      stop.classList.toggle('is-active', on);
      stop.inert = !on;
      tabs[n].setAttribute('aria-selected', String(on));
      tabs[n].tabIndex = on ? 0 : -1;
    });
    // Narrow screens: bring the picked stop into the sideways row without moving the page.
    if (list.scrollWidth > list.clientWidth) {
      const t = tabs[i];
      list.scrollTo({
        left: t.offsetLeft - list.offsetLeft - (list.clientWidth - t.offsetWidth) / 2,
        behavior: 'smooth',
      });
    }
    if (!quiet) history.replaceState(null, '', `#${stops[i].id}`);
    // Keep focus where the person is: a pager button that just became disabled hands it on.
    if (fromPager)
      stops[i].querySelector('.pager button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function highlight(id) {
    tool = id;
    stops.forEach((stop, n) => {
      const has = !!id && stop.dataset.tools.split(' ').includes(id);
      tabs[n].classList.toggle('is-dim', !!id && !has);
      tabs[n].classList.toggle('is-match', has);
    });
    for (const btn of root.querySelectorAll('.tool-btn')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.tool === id));
    }
    note.hidden = !id;
    if (!id) return;
    const count = stops.filter((s) => s.dataset.tools.split(' ').includes(id)).length;
    const clear = make('button', { type: 'button', className: 'link-btn' }, 'Show all');
    clear.addEventListener('click', () => highlight(''));
    note.replaceChildren(
      make('span', {}, `${count} stops with `, make('b', {}, toolNames[id])),
      clear,
    );
  }

  list.addEventListener('keydown', (e) => {
    const to = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: stops.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.max(0, Math.min(stops.length - 1, to)));
    tabs[index].focus();
  });

  root.prepend(rail);
  root.classList.add('is-live');
  const fromHash = stops.findIndex((s) => `#${s.id}` === location.hash);
  const latest = stops.findIndex((s) => 'current' in s.dataset);
  pick(fromHash >= 0 ? fromHash : Math.max(0, latest), false, true);
  for (const btn of root.querySelectorAll('.tool-btn')) btn.setAttribute('aria-pressed', 'false');
}
