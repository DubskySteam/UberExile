// Roadmap: the timeline in the page is the only copy of the data. Without JS it is a static list
// with every stop open. With JS: filter by status and by tool, and each stop's heading becomes a
// button that opens and closes its details. The latest release and the next one start open.
const timeline = document.querySelector('[data-timeline]');
const filters = document.querySelector('[data-filters]');

if (timeline && filters) {
  const stops = [...timeline.querySelectorAll('.stop')];
  const chips = [...filters.querySelectorAll('[data-filter]')];
  const note = filters.querySelector('[data-filter-note]');
  const empty = document.querySelector('[data-filter-empty]');
  const chosen = { status: 'all', tool: 'all' };

  const matches = (stop) =>
    (chosen.status === 'all' || stop.dataset.status === chosen.status) &&
    (chosen.tool === 'all' || stop.dataset.tools.split(' ').includes(chosen.tool));

  const apply = () => {
    let shown = 0;
    for (const stop of stops) {
      stop.hidden = !matches(stop);
      if (!stop.hidden) shown++;
    }
    for (const chip of chips) {
      chip.setAttribute('aria-pressed', String(chosen[chip.dataset.filter] === chip.dataset.value));
    }
    note.textContent =
      shown === stops.length ? `All ${stops.length} stops` : `${shown} of ${stops.length} stops`;
    empty.hidden = shown > 0;
  };

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      chosen[chip.dataset.filter] = chip.dataset.value;
      apply();
    });
  }

  const setOpen = (stop, open) => {
    stop.classList.toggle('is-open', open);
    stop.querySelector('.toggle').setAttribute('aria-expanded', String(open));
    stop.querySelector('.details').inert = !open;
  };

  for (const stop of stops) {
    const heading = stop.querySelector('h2');
    const details = stop.querySelector('.details');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toggle';
    toggle.setAttribute('aria-controls', details.id);
    toggle.append(...heading.childNodes);
    heading.append(toggle);
    toggle.addEventListener('click', () => setOpen(stop, !stop.classList.contains('is-open')));
    const open = 'current' in stop.dataset || stop.dataset.status === 'next';
    setOpen(stop, open);
  }

  filters.hidden = false;
  apply();
}
