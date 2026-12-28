// A buyer you invited arrives through a town portal, and what they pay flies to your sales. Both show
// where the visitor is looking: in the Trade Manager, in the game picture, or in both.
import {
  animate,
  between,
  box,
  burst,
  clamp,
  easeInOut,
  easeOut,
  ink,
  mix,
  onScreen,
  play,
  SPRING,
  TAU,
} from './stage.js';
import { trades } from './trade.js';

const CLOSE_MS = 380;
const COIN = [217, 178, 76];
const COINS = 8;

/** A portal standing on (x, y). Returns a way to close it early. */
function portal(x, y, { size, length }) {
  let closing = length - CLOSE_MS;
  let now = 0;
  const stop = play(length, (g, ms) => {
    now = ms;
    if (ms > closing + CLOSE_MS) return stop();
    const open = easeOut(clamp(ms / 420)) * (1 - easeInOut(clamp((ms - closing) / CLOSE_MS)));
    const rx = 27 * size * open;
    const ry = 58 * size * (0.35 + 0.65 * open);
    const light = g.createRadialGradient(0, 0, 0, 0, 0, ry);
    light.addColorStop(0, `rgba(214, 238, 255, ${0.9 * open})`);
    light.addColorStop(0.35, `rgba(74, 140, 255, ${0.62 * open})`);
    light.addColorStop(0.8, `rgba(16, 46, 140, ${0.6 * open})`);
    light.addColorStop(1, 'rgba(8, 20, 70, 0)');
    g.save();
    g.translate(x, y - ry);
    g.fillStyle = light;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    // Nine arcs inside each other, the inner ones turning faster.
    for (let i = 0; i < 9; i++) {
      const inner = 1 - i * 0.095;
      const from = ms * (0.006 + i * 0.0006) + i * 1.7;
      g.strokeStyle = `rgba(${120 + i * 12}, ${185 + i * 6}, 255, ${(0.85 - i * 0.07) * open})`;
      g.lineWidth = (3.4 - i * 0.26) * size;
      g.beginPath();
      g.ellipse(0, 0, rx * inner, ry * inner, 0, from, from + 1.5 + Math.sin(i * 3) * 0.7);
      g.stroke();
    }
    g.translate(0, ry);
    const ground = g.createRadialGradient(0, 0, 0, 0, 0, 74 * size);
    ground.addColorStop(0, `rgba(90, 150, 255, ${0.4 * open})`);
    ground.addColorStop(1, 'rgba(60, 110, 255, 0)');
    g.fillStyle = ground;
    g.beginPath();
    g.ellipse(0, 0, 74 * size, 15 * size, 0, 0, TAU);
    g.fill();
    g.restore();
  });
  return () => {
    closing = Math.min(closing, now);
  };
}

function coin(g, x, y, turn) {
  g.save();
  g.translate(x, y);
  g.scale(Math.max(0.16, Math.abs(Math.cos(turn))), 1);
  const metal = g.createRadialGradient(-3, -4, 1, 0, 0, 9);
  metal.addColorStop(0, '#fff6d8');
  metal.addColorStop(0.4, ink(COIN));
  metal.addColorStop(1, '#4a3512');
  g.fillStyle = metal;
  g.beginPath();
  g.arc(0, 0, 9, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(40, 26, 6, .75)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(0, 0, 5, 0, TAU);
  g.stroke();
  g.restore();
}

/** Coins fly one after the other from one place to an element. */
function pay(from, target) {
  const to = box(target);
  const coins = Array.from({ length: COINS }, (_, i) => ({
    start: i * 52,
    flight: between(520, 680),
    x: from.cx + between(-16, 16),
    y: from.cy + between(-9, 9),
    overX: mix(from.cx, to.cx, 0.45) + between(-90, 90),
    overY: Math.min(from.cy, to.cy) - between(50, 150),
    turn: between(0, 6),
    landed: false,
  }));
  play(COINS * 52 + 700, (g, ms) => {
    for (const c of coins) {
      const t = (ms - c.start) / c.flight;
      if (t <= 0 || c.landed) continue;
      if (t >= 1) {
        c.landed = true;
        burst(to.cx, to.cy, { count: 5, speed: 0.2, length: 260, color: COIN });
        animate(target, { scale: [1.12, 1] }, { duration: 200, easing: SPRING });
        continue;
      }
      const p = easeInOut(t);
      const curve = (a, b, z) => (1 - p) ** 2 * a + 2 * (1 - p) * p * b + p * p * z;
      coin(g, curve(c.x, c.overX, to.cx), curve(c.y, c.overY, to.cy), c.turn + ms * 0.018);
    }
  });
}

const manager = document.querySelector('[data-trade-manager]');
const deal = manager.querySelector('.app-answer');
const price = manager.querySelector('.deal-price');
/** Sales end up in the history; where there is none, in the chat line that confirms them. */
const sales =
  manager.querySelector('.app-tabs button:last-child') ?? manager.querySelector('.app-chat .mono');
const town = document.querySelector('.screen-fit');
const panel = document.querySelector('.trades-title');

const townSquare = () => {
  const { x, y, w, h } = box(town);
  return { cx: x + w * 0.6, cy: y + h * 0.63, size: w / 1000 };
};

let { stage } = trades.state;
/** Closes the portal of each buyer. */
const portals = new Map();
/** Where the price stood before a sale puts the next buyer in its place. */
let paid = null;

function arrive(buyer) {
  const closes = [];
  if (onScreen(deal)) {
    const { x, y, w } = box(deal);
    closes.push(portal(x + w * 0.66, y + 150, { size: 0.92, length: 2400 }));
  }
  if (town && onScreen(town)) {
    const { cx, cy, size } = townSquare();
    closes.push(portal(cx, cy, { size, length: 3600 }));
  }
  portals.set(buyer, closes);
}

function sell() {
  if (paid) pay(paid, sales);
  if (town && onScreen(town)) {
    const { cx, cy } = townSquare();
    pay({ cx, cy: cy - 30 }, panel);
  }
}

trades.onChange(() => {
  const before = stage;
  stage = trades.state.stage;
  stage.forEach((now, buyer) => {
    if (now === before[buyer]) return;
    if (now === 'here') arrive(buyer);
    else for (const close of portals.get(buyer) ?? []) close();
    if (now === 'sold') sell();
  });
  paid = stage.includes('trading') && onScreen(price) ? box(price) : null;
});
