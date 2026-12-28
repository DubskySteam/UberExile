// One canvas over the page for what can't be laid out: blades, sparks, beams and portals. Places are
// page coordinates, so an effect stays where it started while the page scrolls. Nothing runs between
// two effects, and nothing at all for visitors who asked for less motion.
export const still = matchMedia('(prefers-reduced-motion: reduce)');

export const TAU = Math.PI * 2;
export const SPRING = 'cubic-bezier(.2, 1.5, .4, 1)';
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const between = (a, b) => a + Math.random() * (b - a);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
export const ink = ([r, g, b], alpha = 1) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** The picked theme's colours as [r, g, b]. */
export function colors() {
  const theme = getComputedStyle(document.documentElement);
  const read = (name) =>
    theme
      .getPropertyValue(name)
      .match(/[0-9a-f]{2}/gi)
      .map((part) => Number.parseInt(part, 16));
  return {
    accent: read('--accent'),
    strong: read('--accent-strong'),
    text: read('--text'),
    back: read('--bg'),
  };
}

/** Where an element is on the page; `cx` and `cy` are its middle. */
export function box(el) {
  const { left, top, width: w, height: h } = el.getBoundingClientRect();
  const x = left + scrollX;
  const y = top + scrollY;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/** Whether any part of an element is on the screen. */
export function onScreen(el) {
  const { top, bottom, height } = el.getBoundingClientRect();
  return height > 0 && bottom > 0 && top < innerHeight;
}

/** Moves an element for a moment; its own styles are what it returns to. */
export const animate = (el, frames, options) =>
  still.matches ? null : el.animate(frames, { fill: 'backwards', ...options });

/** Most pixels drawn per frame, so a large sharp screen doesn't slow the page down. */
const MAX_PIXELS = 5e6;

const canvas = document.createElement('canvas');
canvas.className = 'stage';
canvas.setAttribute('aria-hidden', 'true');
canvas.hidden = true;
document.body.append(canvas);
const ctx = canvas.getContext('2d');
const effects = new Set();
let running = false;

function fit() {
  const { clientWidth: w, clientHeight: h } = canvas;
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  return scale;
}

function frame() {
  const scale = fit();
  const now = performance.now();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (still.matches) effects.clear();
  for (const effect of effects) {
    const ms = Math.max(0, now - effect.start);
    if (ms > effect.length) {
      effects.delete(effect);
      continue;
    }
    ctx.setTransform(scale, 0, 0, scale, -scrollX * scale, -scrollY * scale);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // A frame that took long moves things on by a little, not by a jump.
    effect.draw(ctx, ms, Math.min(50, ms - effect.last));
    effect.last = ms;
  }
  running = effects.size > 0;
  canvas.hidden = !running;
  if (running) requestAnimationFrame(frame);
}

/** Runs `draw(ctx, ms, sinceLastFrame)` for `length` milliseconds. Returns a way to end it early. */
export function play(length, draw) {
  if (still.matches) return () => {};
  const effect = { start: performance.now(), last: 0, length, draw };
  effects.add(effect);
  if (!running) {
    running = true;
    canvas.hidden = false;
    requestAnimationFrame(frame);
  }
  return () => effects.delete(effect);
}

/** A ring that runs outwards and thins. `flat` lays it on the ground. */
export function ring(x, y, { radius = 90, length = 480, color = colors().strong, flat = 1 } = {}) {
  play(length, (g, ms) => {
    const t = ms / length;
    const r = radius * easeOut(t) + 2;
    g.strokeStyle = ink(color, 0.8 * (1 - t));
    g.lineWidth = 5 * (1 - t) + 0.4;
    g.beginPath();
    g.ellipse(x, y, r, r * flat, 0, 0, TAU);
    g.stroke();
  });
}

/** Sparks that fly off in every direction and fall. */
export function burst(x, y, { count = 22, speed = 0.42, length = 560, color } = {}) {
  const shade = color ?? colors().strong;
  const sparks = Array.from({ length: count }, () => {
    const angle = between(0, TAU);
    const v = speed * between(0.3, 1);
    const life = length * between(0.55, 1);
    return { x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life, r: between(1.2, 2.8) };
  });
  play(length, (g, ms, dt) => {
    g.globalCompositeOperation = 'lighter';
    for (const spark of sparks) {
      if (ms > spark.life) continue;
      spark.vy += 0.0007 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      g.fillStyle = ink(shade, 1 - ms / spark.life);
      g.beginPath();
      g.arc(spark.x, spark.y, spark.r, 0, TAU);
      g.fill();
    }
  });
}
