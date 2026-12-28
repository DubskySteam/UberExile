// A picked theme opens from its button: the page in its new colours grows out of it as a circle,
// with the rim turning around the edge.
import { box, colors, ink, play, still, TAU } from './stage.js';

const OPEN_MS = 760;
/** The page transition that is running, if any. */
let opening = null;

/** The rim, drawn in step with the growing circle. */
function rim(button, radius, circle) {
  const { cx, cy } = box(button);
  const { accent, strong } = colors();
  play(OPEN_MS, (g, ms) => {
    const t = ms / OPEN_MS;
    const grown = circle.effect.getComputedTiming().progress ?? 1;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const layer = i % 5;
      const from = i * 0.2417 * TAU + t * 7;
      g.strokeStyle = ink(i % 3 ? accent : strong, (1 - t) * (0.75 - layer * 0.11));
      g.lineWidth = 2 + layer * 1.6;
      g.beginPath();
      g.arc(cx, cy, Math.max(0, radius * grown * (1 - layer * 0.012) - 4), from, from + 0.55);
      g.stroke();
    }
  });
}

/** Runs `apply`, which switches the theme, behind the opening circle. */
export function openTheme(button, apply) {
  // One at a time: a page transition on top of a running one can take the browser tab down.
  if (opening || still.matches || !document.startViewTransition) return apply();
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const { clientWidth, clientHeight } = document.documentElement;
  const radius = Math.hypot(Math.max(x, clientWidth - x), Math.max(y, clientHeight - y));
  opening = document.startViewTransition(apply);
  opening.ready
    .then(() => {
      const circle = document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: OPEN_MS,
          easing: 'cubic-bezier(.45, 0, .25, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
      rim(button, radius, circle);
    })
    // The browser skipped the transition (a hidden tab): the theme is switched all the same.
    .catch(() => {});
  opening.finished.finally(() => {
    opening = null;
  });
}

/** The link or button at a point of the window, whatever is drawn on top of it. */
const at = (x, y) =>
  [...document.querySelectorAll('a, button')].find((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return x > left && x < right && y > top && y < bottom;
  });

// While the circle grows, the browser gives every press to the page as a whole, and a press that
// starts or ends in that time clicks nothing. It is passed on to what is under the pointer. Ending the
// circle early instead can take the browser tab down.
const page = document.documentElement;
let press = null;
addEventListener('pointerdown', ({ target, button, clientX, clientY }) => {
  press = button === 0 ? { under: at(clientX, clientY), missed: target === page } : null;
});
addEventListener('pointerup', ({ target, clientX, clientY }) => {
  const { under, missed } = press ?? {};
  press = null;
  if ((missed || target === page) && under === at(clientX, clientY)) under?.click();
});
addEventListener('pointercancel', () => {
  press = null;
});
