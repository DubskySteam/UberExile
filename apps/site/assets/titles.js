// Titles are cut open by a blade. The page title opens with the page (motion.css), the others when
// they come into view; the sentence beside a title follows it. A title that is on the screen before
// this script runs is left alone.
import { animate, box, clamp, colors, easeInOut, ink, play, still } from './stage.js';

const OPEN_MS = 560;
const TITLES =
  '.section-head h2, .home-pair h2, .versus h2, .leaves h2, .ahead h2, .closing-text h2';

/** The blade that runs along the edge of an opening title, in step with its animation. */
function blade(title, opening) {
  const at = box(title);
  const { strong } = colors();
  const { delay, duration } = opening.effect.getTiming();
  const end = delay + duration;
  const since = opening.currentTime ?? 0;
  play(end + 160 - since, (g, ms) => {
    const time = since + ms;
    if (time < delay) return;
    // The edge of the clip starts a little before the title and ends a little behind it.
    const x = at.x + at.w * (1.16 * easeInOut(clamp((time - delay) / duration)) - 0.07);
    const reach = at.h * 0.72;
    const shine = g.createLinearGradient(0, at.cy - reach, 0, at.cy + reach);
    shine.addColorStop(0, ink(strong, 0));
    shine.addColorStop(0.5, `rgba(255, 250, 236, ${1 - clamp((time - end) / 160)})`);
    shine.addColorStop(1, ink(strong, 0));
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = shine;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + reach * 0.36, at.cy - reach);
    g.lineTo(x - reach * 0.36, at.cy + reach);
    g.stroke();
  });
}

const pageTitle = document.querySelector('h1');
const [opening] = pageTitle?.getAnimations() ?? [];
if (opening) blade(pageTitle, opening);

/** What waits for each heading's parent: the clipped title itself never counts as in view. */
const waiting = new Map();
const seen = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const { title, moves } = waiting.get(target);
      waiting.delete(target);
      blade(title, moves[0]);
      for (const move of moves) move.play();
    }
  },
  { rootMargin: '0px 0px -16% 0px' },
);

for (const title of still.matches ? [] : document.querySelectorAll(TITLES)) {
  if (title.getBoundingClientRect().top < innerHeight) continue;
  const moves = [
    animate(
      title,
      {
        clipPath: [
          'polygon(-2% -20%, -2% -20%, -14% 130%, -14% 130%)',
          'polygon(-2% -20%, 116% -20%, 104% 130%, -14% 130%)',
        ],
      },
      { duration: OPEN_MS, easing: 'cubic-bezier(.65, 0, .35, 1)' },
    ),
  ];
  const beside = title.nextElementSibling;
  if (beside?.matches('.lede'))
    moves.push(
      animate(
        beside,
        { opacity: [0, 1], translate: ['20px 0', '0 0'] },
        { duration: 520, delay: 260, easing: 'cubic-bezier(.16, 1, .3, 1)' },
      ),
    );
  for (const move of moves) move.pause();
  waiting.set(title.parentElement, { title, moves });
  seen.observe(title.parentElement);
}

/** Shows every title that still waits. */
function showAll() {
  for (const { moves } of waiting.values()) for (const move of moves) move.cancel();
  waiting.clear();
  seen.disconnect();
}
addEventListener('beforeprint', showAll);
still.addEventListener('change', showAll);
