// Credits: pick a project in the list to see in the card beside it exactly what UberExile uses
// from it. The first starts picked, or the one in the URL hash (credits.html#st-poere); arrow keys
// step through the list. Without JS every card shows and the list links to them.
const root = document.querySelector('[data-credits]');

function setup() {
  const cards = [...root.querySelectorAll('.credit')];
  const links = [...root.querySelectorAll('.roster a')];
  const holder = root.querySelector('.cr-cards');
  const stacked = () =>
    holder.getBoundingClientRect().top <
    root.querySelector('.roster').getBoundingClientRect().top - 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const indexOf = (hash) => cards.findIndex((c) => `#${c.id}` === hash);

  const pick = (i, { scroll = false, quiet = false } = {}) => {
    for (const [n, card] of cards.entries()) card.classList.toggle('is-active', n === i);
    for (const a of links) a.setAttribute('aria-current', String(a.hash === `#${cards[i].id}`));
    if (!quiet) history.replaceState(null, '', `#${cards[i].id}`);
    // One column: the card is above the list, so bring it into view.
    if (scroll && stacked()) {
      holder.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    }
  };

  root.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('.roster a');
    const i = a ? indexOf(a.hash) : -1;
    if (i < 0) return;
    e.preventDefault();
    pick(i, { scroll: true });
  });

  root.querySelector('.roster').addEventListener('keydown', (e) => {
    const at = links.indexOf(document.activeElement);
    if (at < 0) return;
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1 }[e.key];
    if (to === undefined || to < 0 || to >= links.length) return;
    e.preventDefault();
    links[to].focus();
    pick(indexOf(links[to].hash));
  });

  addEventListener('hashchange', () => {
    if (indexOf(location.hash) >= 0) pick(indexOf(location.hash), { quiet: true });
  });

  root.classList.add('is-live');
  pick(Math.max(0, indexOf(location.hash)), { quiet: true });
}

if (root) setup();
