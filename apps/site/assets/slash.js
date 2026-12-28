// What a strike leaves behind: the crescent of the cut, and the label on the ground in two halves.
import { clamp, easeOut, ink } from './stage.js';

const LABEL_FONT = "'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif";

/** A cut that opens along its sweep and thins out; `t` runs from 0 to 1. */
export function crescent(g, { x, y, radius, turn, flip }, t, { accent, strong }) {
  const fade = 1 - clamp((t - 0.3) / 0.7);
  if (fade <= 0) return;
  const from = -1.25;
  const to = from + 2.5 * easeOut(clamp(t / 0.35));
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(flip ? -1 : 1, 0.6);
  g.translate(-radius * 0.72, 0);
  g.globalCompositeOperation = 'lighter';
  const wedge = (width, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, radius, from, to);
    g.ellipse(-width / 2, 0, Math.max(1, radius - width / 2), radius, 0, to, from, true);
    g.closePath();
    g.fill();
  };
  // A soft glow in six layers, the blade's colour, and the white edge.
  for (let i = 0; i < 6; i++) wedge(radius * (0.62 - i * 0.09) * fade, ink(accent, 0.13 * fade));
  wedge(radius * 0.2 * fade, ink(strong, 0.75 * fade));
  wedge(radius * 0.09 * fade, `rgba(255, 250, 238, ${fade})`);
  g.restore();
}

/** A chore as a label on the ground, the way loot lies there. */
export function label(text, size, { back, strong, text: words }) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = `600 ${size}px ${LABEL_FONT}`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + size * 1.5);
  const h = Math.ceil(size * 1.95);
  canvas.width = w * 2;
  canvas.height = h * 2;
  g.scale(2, 2);
  g.fillStyle = ink(back);
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink(strong);
  g.lineWidth = 1.5;
  g.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
  g.font = font;
  g.fillStyle = ink(words);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 1);
  return { canvas, w, h };
}

/** The label dropping in; `t` runs from 0 to 1. */
export function drawLabel(g, { canvas, w, h }, x, y, t) {
  if (t <= 0) return;
  const landed = easeOut(t);
  g.save();
  g.globalAlpha = t;
  g.translate(x, y - 22 * (1 - landed));
  g.scale(0.7 + 0.3 * landed, 0.7 + 0.3 * landed);
  g.drawImage(canvas, -w / 2, -h / 2, w, h);
  g.restore();
}

/** Both halves of a cut label, sliding apart along the cut and falling. */
export function drawHalves(g, { canvas, w, h }, x, y, turn, ms) {
  const alpha = 1 - clamp((ms - 160) / 380);
  if (alpha <= 0) return;
  const gap = 5 + ms * 0.085;
  const cut = [Math.cos(turn), Math.sin(turn)];
  for (const side of [-1, 1]) {
    const away = [-cut[1] * side, cut[0] * side];
    g.save();
    g.globalAlpha = alpha;
    g.translate(
      x + away[0] * gap * 0.5 + side * gap * 0.8,
      y + away[1] * gap * 0.4 + 0.00055 * ms * ms,
    );
    g.rotate(side * ms * 0.0009);
    g.beginPath();
    g.moveTo(-cut[0] * w, -cut[1] * w);
    g.lineTo(cut[0] * w, cut[1] * w);
    g.lineTo((cut[0] + away[0]) * w, (cut[1] + away[1]) * w);
    g.lineTo((away[0] - cut[0]) * w, (away[1] - cut[1]) * w);
    g.closePath();
    g.clip();
    g.drawImage(canvas, -w / 2, -h / 2, w, h);
    g.restore();
  }
}
