// The price check drops the listings onto the line; a loot beam marks the cheapest one.
import { price } from './price.js';
import { box, clamp, colors, easeOut, ink, onScreen, play, ring } from './stage.js';

const HEIGHT = 300;
const LENGTH = 1700;
/** The first listing has landed by then. */
const LANDED = 420;
/** Width and strength, from the glow to the core. */
const LAYERS = [
  [46, 0.1],
  [22, 0.2],
  [9, 0.45],
  [2.5, 1],
];

function beam(x, y) {
  const { strong } = colors();
  ring(x, y, { radius: 58, flat: 0.34, color: strong });
  play(LENGTH, (g, ms) => {
    const up = easeOut(clamp(ms / 200));
    const alpha = up * (1 - clamp((ms - LENGTH + 600) / 600));
    const height = HEIGHT * up;
    g.globalCompositeOperation = 'lighter';
    for (const [width, strength] of LAYERS) {
      const light = g.createLinearGradient(0, y, 0, y - height);
      light.addColorStop(0, ink(strong, alpha * strength));
      light.addColorStop(0.55, ink(strong, alpha * strength * 0.6));
      light.addColorStop(1, ink(strong, 0));
      g.fillStyle = light;
      g.fillRect(x - width / 2, y - height, width, height);
    }
    for (let i = 0; i < 7; i++) {
      const risen = (ms * 0.00045 + i / 7) % 1;
      g.fillStyle = ink(strong, alpha * (1 - risen) * 0.9);
      g.fillRect(x + Math.sin(i * 9 + ms * 0.004) * 12, y - risen * height, 2, 2);
    }
  });
}

const cheapest = document.querySelector('.scale .dot');
let { checked } = price.state;
price.onChange(() => {
  if (checked || !price.state.checked) return;
  checked = true;
  setTimeout(() => {
    if (!onScreen(cheapest)) return;
    const { cx, cy } = box(cheapest);
    beam(cx, cy);
  }, LANDED);
});
