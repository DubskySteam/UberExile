// A small view helper for the working tools on the site. The HTML already shows the first state, so
// a page is complete without scripts; elements only name what changes:
//   data-text="path"                   the text
//   data-attr="name:path; --var:path"  attributes and CSS variables
//   data-do="click:path"               what an event calls
//   data-each="path"                   one copy of the <template> child per entry, drawn from it
// Paths point into the plain object that a view function returns ("m.rows", "row.label").

const BOUND = '[data-text],[data-attr],[data-do],[data-each]';
const cache = new WeakMap();
const views = new WeakMap();

const at = (view, path) => path.split('.').reduce((v, key) => v?.[key], view);

const pairs = (list) =>
  list
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const cut = p.indexOf(':');
      return [p.slice(0, cut).trim(), p.slice(cut + 1).trim()];
    });

/** The bound elements of `scope`, without the ones that belong to a list inside it. */
function boundIn(scope) {
  const known = cache.get(scope);
  if (known) return known;
  const found = [...scope.querySelectorAll(BOUND)].filter((el) => {
    const list = el.parentElement.closest('[data-each]');
    return !list || !scope.contains(list);
  });
  if (scope.matches(BOUND)) found.unshift(scope);
  const bound = found.map((el) => ({
    el,
    text: el.dataset.text,
    attrs: pairs(el.dataset.attr ?? ''),
    events: pairs(el.dataset.do ?? ''),
    each: el.dataset.each,
  }));
  for (const { el, events } of bound) {
    for (const [type, path] of events) {
      el.addEventListener(type, (event) => at(views.get(scope), path)?.(event));
    }
  }
  cache.set(scope, bound);
  return bound;
}

function setAttr(el, name, value) {
  if (name.startsWith('--')) el.style.setProperty(name, value ?? '');
  else if (name === 'value') {
    if (el.value !== String(value)) el.value = value;
  } else if (name === 'checked') el.checked = Boolean(value);
  else if (name.startsWith('aria-')) el.setAttribute(name, String(value));
  else if (value === false || value === null || value === undefined) el.removeAttribute(name);
  else el.setAttribute(name, value === true ? '' : value);
}

/** Draws a list. Rows are reused by position, so focus stays where it was. */
function fillList(list, entries) {
  const template = list.querySelector(':scope > template');
  const rows = [...list.children].filter((el) => el !== template);
  entries.forEach((entry, i) => {
    let row = rows[i];
    if (!row) {
      row = template.content.firstElementChild.cloneNode(true);
      list.append(row);
    }
    fill(row, entry);
  });
  for (const extra of rows.slice(entries.length)) extra.remove();
}

function fill(scope, view) {
  views.set(scope, view);
  for (const { el, text, attrs, each } of boundIn(scope)) {
    if (each) fillList(el, at(view, each) ?? []);
    if (text) {
      const next = String(at(view, text) ?? '');
      if (el.textContent !== next) el.textContent = next;
    }
    for (const [name, path] of attrs) setAttr(el, name, at(view, path));
  }
}

/** Shared state: every view mounted on it is drawn again after `set`. */
export function store(state) {
  const draws = new Set();
  return {
    state,
    set(patch) {
      Object.assign(state, patch);
      for (const draw of draws) draw();
    },
    onChange: (draw) => draws.add(draw),
  };
}

/** Draws `view(...states)` into `root` now and after every change to one of the stores. */
export function mount(root, view, ...stores) {
  if (!root) return;
  const draw = () => fill(root, view(...stores.map((s) => s.state)));
  for (const s of stores) s.onChange(draw);
  draw();
}
