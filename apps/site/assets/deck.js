// Home showcase. Playing a card (ui.js switches the panel) flies its art from the hand onto the
// stage, which then glows once and throws sparks into the page embers. With a mouse, the stage
// tilts towards the pointer. Both are off for reduced motion; narrow screens, where the hand is a
// sideways strip under the stage, just swap the stage.
//
// The flying copy is built at the stage's full size and starts scaled down onto the card (FLIP),
// so only `transform` and `opacity` animate and the image is sharp when it lands. It lives on
// <body>, outside anything that clips, and the deck is scrolled into view first when the stage
// is cut off by the window.
const deck = document.querySelector('.deck');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 56rem)');

const FLIGHT_MS = 640;
const GLOW_MS = 520;
const EDGE = 12;

function angleOf(el) {
  const t = getComputedStyle(el).transform;
  if (!t || t === 'none') return 0;
  const m = new DOMMatrix(t);
  return (Math.atan2(m.b, m.a) * 180) / Math.PI;
}

const embersHold = (on) => document.dispatchEvent(new CustomEvent('embers:hold', { detail: on }));

/** Resolves once the deck is fully in view (scrolling it there if the stage is cut off). */
function bringIntoView(stage) {
  const r = deck.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  if (s.top >= EDGE && s.bottom <= innerHeight - EDGE) return Promise.resolve();
  const fits = r.height <= innerHeight - 2 * EDGE;
  deck.scrollIntoView({ block: fits ? 'center' : 'start', behavior: 'smooth' });
  return new Promise((resolve) => {
    const listener = new AbortController();
    const done = () => {
      listener.abort();
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, 700); // browsers without `scrollend`, or nothing to scroll
    addEventListener('scrollend', done, { signal: listener.signal });
  });
}

let flight;
let plays = 0;
let target = null;

async function fly(card, stage) {
  const play = ++plays;
  target = stage;
  flight?.finish();
  stage.classList.add('is-landing');
  await bringIntoView(stage);
  if (play !== plays) {
    // Another card was played meanwhile; its own call takes over (maybe of this same stage).
    if (stage !== target) stage.classList.remove('is-landing');
    return;
  }

  const art = card.querySelector('.card-art');
  const shot = stage.querySelector('img');
  const from = art.getBoundingClientRect(); // box of the rotated card art
  const to = shot.getBoundingClientRect();
  const start = art.offsetWidth / to.width;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const turn = angleOf(card);

  // Same file as the card art, so it is already loaded and decoded.
  const ghost = document.createElement('div');
  ghost.className = 'flight';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.append(art.querySelector('img').cloneNode());
  Object.assign(ghost.style, {
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
  });
  document.body.append(ghost);
  embersHold(true);

  // Up out of the hand first, then across onto the stage.
  const mid = start + (1 - start) * 0.35;
  flight = ghost.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(${start})` },
      {
        transform: `translate(${dx * 0.7}px, ${dy * 0.7 - 48}px) rotate(${-turn * 0.4}deg) scale(${mid})`,
        offset: 0.4,
      },
      { transform: 'none' },
    ],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' },
  );
  flight.finished.then(() => {
    // The stage shows the same picture under the copy; the copy's glow fades out over it.
    stage.classList.remove('is-landing');
    embersHold(false);
    const r = stage.getBoundingClientRect();
    document.dispatchEvent(
      new CustomEvent('embers:burst', {
        detail: { left: r.left, top: r.top, width: r.width, height: r.height },
      }),
    );
    ghost
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: GLOW_MS, easing: 'ease-out' })
      .finished.then(() => ghost.remove());
  });
}

function tilt(stage) {
  let frame = 0;
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      stage.classList.add('is-tilting');
      stage.style.setProperty('--ry', `${((px - 0.5) * 6).toFixed(2)}deg`);
      stage.style.setProperty('--rx', `${((0.5 - py) * 5).toFixed(2)}deg`);
      stage.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      stage.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });
  });
  stage.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    stage.classList.remove('is-tilting');
    stage.style.removeProperty('--rx');
    stage.style.removeProperty('--ry');
  });
}

if (deck && !calm) {
  // ui.js has already made the first selection. A click can switch twice (focus, then click), so
  // only a change of card is a play.
  let played = deck.querySelector('[role="tab"][aria-selected="true"]');
  deck.addEventListener('switch', (e) => {
    const card = e.detail;
    if (card === played) return;
    played = card;
    const stage = document
      .getElementById(card.getAttribute('aria-controls'))
      ?.querySelector('.stage');
    if (stage && !narrow.matches) fly(card, stage);
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    for (const stage of deck.querySelectorAll('.stage')) tilt(stage);
  }
}
