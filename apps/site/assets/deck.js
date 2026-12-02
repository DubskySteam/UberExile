// Home showcase. Playing a card (ui.js switches the panel) flies a copy of its art from the hand
// onto the stage, which then flares and throws sparks into the page embers. With a mouse, the stage
// tilts towards the pointer. Both are off for reduced motion.
const deck = document.querySelector('.deck');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function angleOf(el) {
  const t = getComputedStyle(el).transform;
  if (!t || t === 'none') return 0;
  const m = new DOMMatrix(t);
  return (Math.atan2(m.b, m.a) * 180) / Math.PI;
}

let flight;

function fly(card, stage) {
  flight?.finish();
  const art = card.querySelector('.card-art');
  const from = art.getBoundingClientRect();
  const to = stage.getBoundingClientRect();
  // Unrotated size, centred on the (rotated) card art.
  const w = art.offsetWidth;
  const h = art.offsetHeight;
  const x = from.left + from.width / 2 - w / 2;
  const y = from.top + from.height / 2 - h / 2;
  const dx = to.left + to.width / 2 - (x + w / 2);
  const dy = to.top + to.height / 2 - (y + h / 2);
  const scale = to.width / w;
  const turn = angleOf(card);

  const ghost = art.cloneNode(true);
  ghost.classList.add('flight');
  Object.assign(ghost.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  document.body.append(ghost);
  stage.classList.remove('is-lit');
  stage.classList.add('is-landing');

  // Up out of the hand first, then across onto the stage.
  flight = ghost.animate(
    [
      { transform: `translate(0, 0) rotate(${turn}deg) scale(1)`, filter: 'brightness(1.5)' },
      {
        transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 48}px) rotate(${-turn * 0.4}deg) scale(${1 + (scale - 1) * 0.35})`,
        filter: 'brightness(1.3)',
        offset: 0.4,
      },
      {
        transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${scale})`,
        filter: 'brightness(1)',
      },
    ],
    { duration: 640, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' },
  );
  flight.finished.then(() => {
    ghost.remove();
    stage.classList.remove('is-landing');
    void stage.offsetWidth; // restart the flare
    stage.classList.add('is-lit');
    const r = stage.getBoundingClientRect();
    document.dispatchEvent(
      new CustomEvent('embers:burst', {
        detail: { left: r.left, top: r.top, width: r.width, height: r.height },
      }),
    );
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
    if (stage) fly(card, stage);
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    for (const stage of deck.querySelectorAll('.stage')) tilt(stage);
  }
}
