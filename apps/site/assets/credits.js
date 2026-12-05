// Character select (credits page): the roster picks which credit stands on the stage (click or
// arrow keys, or Previous and Next), each row with its emblem as the portrait, and the league menu
// filters it. The first character in view stays picked when the league changes; the panel's
// Visit button follows the pick. Without JS every stage is shown with its own Visit link and the roster stays hidden.
const root = document.querySelector('[data-select]');

if (root) {
  const roster = root.querySelector('[data-roster]');
  const list = roster.querySelector('.chars');
  const league = roster.querySelector('[data-league]');
  const chars = [...roster.querySelectorAll('.char')];
  const play = roster.querySelector('[data-play]');
  const stageOf = (c) => document.getElementById(c.getAttribute('aria-controls'));

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  list.setAttribute('aria-label', 'Credits');
  for (const li of list.children) li.setAttribute('role', 'presentation');

  const pick = (char, focus = false) => {
    root.dataset.cat = char.dataset.cat;
    for (const c of chars) {
      const on = c === char;
      c.setAttribute('aria-selected', String(on));
      c.tabIndex = on ? 0 : -1;
      stageOf(c).classList.toggle('is-on', on);
      stageOf(c).inert = !on;
    }
    // A credit whose site is gone has no Visit link; the button then shows as unavailable.
    const visit = stageOf(char).querySelector('.play');
    if (visit) {
      play.href = visit.href;
      play.removeAttribute('aria-disabled');
    } else {
      play.removeAttribute('href');
      play.setAttribute('aria-disabled', 'true');
    }
    play.setAttribute('aria-label', `Visit ${char.querySelector('.char-name').textContent}`);
    if (focus) char.focus();
  };

  for (const c of chars) {
    c.hidden = false;
    c.setAttribute('role', 'tab');
    const emblem = stageOf(c).querySelector('.figure svg').cloneNode(true);
    c.querySelector('.char-portrait').append(emblem);
    stageOf(c).setAttribute('role', 'tabpanel');
    c.addEventListener('click', () => pick(c));
  }

  // Moves the pick to another character in view: by key (position from the current one) or by
  // the Previous and Next buttons.
  const go = (where, focus) => {
    const shown = chars.filter((c) => !c.hidden);
    const i = shown.findIndex((c) => c.getAttribute('aria-selected') === 'true');
    const to = where(i, shown.length);
    if (to === undefined) return false;
    pick(shown[(to + shown.length) % shown.length], focus);
    return true;
  };

  list.addEventListener('keydown', (e) => {
    const moved = go(
      (i, n) =>
        ({
          ArrowDown: i + 1,
          ArrowRight: i + 1,
          ArrowUp: i - 1,
          ArrowLeft: i - 1,
          Home: 0,
          End: n - 1,
        })[e.key],
      true,
    );
    if (moved) e.preventDefault();
  });

  for (const b of roster.querySelectorAll('[data-step]')) {
    b.addEventListener('click', () => go((i) => i + Number(b.dataset.step), false));
  }

  league.addEventListener('change', () => {
    for (const c of chars) c.hidden = league.value !== 'all' && c.dataset.cat !== league.value;
    const current = chars.find((c) => c.getAttribute('aria-selected') === 'true');
    if (current.hidden) pick(chars.find((c) => !c.hidden));
  });

  roster.hidden = false;
  root.classList.add('is-live');
  pick(chars[0]);
}
