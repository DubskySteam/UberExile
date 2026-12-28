// "Cast Flicker Strike": the chores drop onto the hero as labels, and an exile who is suddenly
// somewhere else cuts them down, each one faster than the last. The final strike goes through the
// word in the title. Only the button starts it; pressing anything in the hero ends it.
import { POSE_COUNT, stamp } from './exile.js';
import { crescent, drawHalves, drawLabel, label } from './slash.js';
import { animate, between, box, clamp, colors, ink, mix, play, TAU } from './stage.js';

const CHORES = [
  'Alt-tab',
  'Type the base',
  'Read the listings',
  'Guess a price',
  'Whisper back',
  'Find the tab',
  'Count to 250',
  'Find the typo',
  'Stop the clock',
  'Write /invite',
];
/** Where the labels lie, across and down the hero. A narrow screen gets the first six chores. */
const WIDE = [
  [0.1, 0.12],
  [0.31, 0.04],
  [0.56, 0.1],
  [0.83, 0.05],
  [0.2, 0.46],
  [0.44, 0.36],
  [0.69, 0.42],
  [0.91, 0.38],
  [0.36, 0.78],
  [0.74, 0.8],
];
const NARROW = [
  [0.24, 0.02],
  [0.72, 0.16],
  [0.3, 0.34],
  [0.76, 0.48],
  [0.26, 0.68],
  [0.68, 0.86],
];

/** The first strike waits for the labels to lie there; then the steps get shorter. */
const FIRST_STRIKE = 560;
const SLOWEST = 160;
const FASTEST = 62;
/** A breath before the last strike. */
const PAUSE = 130;
const FRENZY_CHARGES = 5;
const STEEL = '#fffaf0';

const hero = document.querySelector('.hero');
const word = document.querySelector('.cut');
let end = () => {};

/** The next label is always far from the last one: a jump, never a walk. */
function erratic(targets) {
  const [first, ...rest] = targets;
  const order = [first];
  while (rest.length) {
    const from = order.at(-1);
    const distance = (t) => Math.hypot(t.x - from.x, t.y - from.y);
    rest.sort((a, b) => distance(b) - distance(a));
    order.push(...rest.splice(rest.length > 1 && Math.random() < 0.4 ? 1 : 0, 1));
  }
  return order;
}

/** The labels, spread over the part of the hero that is on the screen. */
function chores(narrow, theme) {
  const area = box(hero);
  const top = Math.max(area.y, scrollY + 90);
  const bottom = Math.min(area.y + area.h, scrollY + innerHeight - 40);
  const height = clamp(bottom - top, 320, 620);
  return (narrow ? NARROW : WIDE).map(([across, down], i) => {
    const drawing = label(CHORES[i], narrow ? 16 : 21, theme);
    const { w, h } = drawing;
    return {
      label: drawing,
      x: clamp(area.x + area.w * across, area.x + w / 2, area.x + area.w - w / 2),
      y: top + h / 2 + (height - h) * down,
      w,
    };
  });
}

/** When and from where each target is hit. */
function plan(targets, size) {
  let at = FIRST_STRIKE;
  return targets.map((target, i) => {
    if (!target.label) at += PAUSE;
    const flip = Math.random() < 0.5;
    const strike = {
      ...target,
      at,
      flip,
      size: target.label ? size : size * 1.15,
      pose: i % POSE_COUNT,
      turn: between(-0.75, 0.75),
      radius: clamp(target.w * 0.62, 34 * size, 105 * size),
      standX: target.x + (flip ? 1 : -1) * (Math.min(target.w, 170) * 0.36 + 26 * size),
      standY: target.y + 44 * size,
    };
    at += mix(SLOWEST, FASTEST, i / (targets.length - 1));
    return strike;
  });
}

/** The jump from the last target: a streak of light and three ghosts along the way. */
function jump(g, from, to, age, { accent, strong }) {
  const left = 1 - age / 200;
  if (left <= 0) return;
  const lift = 46 * to.size;
  const streak = g.createLinearGradient(
    from.standX,
    from.standY - lift,
    to.standX,
    to.standY - lift,
  );
  streak.addColorStop(0, ink(accent, 0));
  streak.addColorStop(1, ink(strong, 0.55 * left));
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = streak;
  g.lineWidth = 9 * to.size * left;
  g.beginPath();
  g.moveTo(from.standX, from.standY - lift);
  g.lineTo(to.standX, to.standY - lift);
  g.stroke();
  g.globalCompositeOperation = 'source-over';
  for (let i = 1; i < 4; i++)
    stamp(g, {
      ...to,
      pose: from.pose,
      x: mix(from.standX, to.standX, i / 4),
      y: mix(from.standY, to.standY, i / 4),
      body: ink(strong),
      alpha: 0.26 * left * (i / 3),
    });
}

/** Frenzy charges circle the exile, one more for every second kill. */
function charges(g, { standX, standY, size }, kills, ms, gone) {
  const count = Math.min(FRENZY_CHARGES, Math.ceil(kills / 2));
  const reach = (44 + gone * 90) * size;
  const radius = 13 * size;
  const alpha = 1 - gone;
  for (let i = 0; i < count; i++) {
    const angle = ms * 0.007 + (i / count) * TAU;
    const x = standX + Math.cos(angle) * reach;
    const y = standY - 50 * size + Math.sin(angle) * reach * 0.42;
    const glow = g.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(232, 255, 214, ${alpha})`);
    glow.addColorStop(0.35, `rgba(120, 214, 72, ${0.85 * alpha})`);
    glow.addColorStop(1, 'rgba(60, 160, 30, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fill();
  }
}

/** The word in the title comes apart along a cut and closes again. */
function split() {
  const text = word.textContent;
  const halves = [
    ['is-top', '15px -9px'],
    ['is-low', '-13px 8px'],
  ].map(([side, apart]) => {
    const half = document.createElement('span');
    half.className = `cut-half ${side}`;
    half.setAttribute('aria-hidden', 'true');
    half.textContent = text;
    word.append(half);
    const move = { translate: ['0 0', apart, apart, '0 0'], offset: [0, 0.22, 0.6, 1] };
    animate(half, move, { duration: 780, easing: 'cubic-bezier(.2, .9, .2, 1)' });
    return half;
  });
  word.classList.add('is-split');
  const close = () => {
    for (const half of halves) half.remove();
    word.classList.remove('is-split');
  };
  const timer = setTimeout(close, 780);
  return () => {
    clearTimeout(timer);
    close();
  };
}

function cast() {
  end();
  const theme = colors();
  const narrow = hero.clientWidth < 700;
  const title = box(word);
  const targets = erratic(chores(narrow, theme));
  const titleShows = title.y > scrollY;
  if (titleShows) targets.push({ x: title.cx, y: title.cy, w: title.w });
  const strikes = plan(targets, narrow ? 0.74 : 1.12);
  const last = strikes.at(-1);
  const body = ink(theme.text);
  const ghost = ink(theme.strong);
  const sparks = [];
  let kills = 0;
  let close = () => {};

  const hit = (strike) => {
    kills++;
    for (let i = 0; i < 10; i++)
      sparks.push({
        x: strike.x,
        y: strike.y,
        vx: between(-0.42, 0.42),
        vy: between(-0.5, 0.12),
        life: between(180, 380),
        age: 0,
      });
    if (strike === last && titleShows) close = split();
  };

  const stop = play(last.at + 480, (g, ms, dt) => {
    while (kills < strikes.length && ms >= strikes[kills].at) hit(strikes[kills]);
    strikes.forEach(({ label: drawing, x, y, turn, at }, i) => {
      if (!drawing) return;
      if (ms < at) drawLabel(g, drawing, x, y, clamp((ms - i * 38) / 170));
      else drawHalves(g, drawing, x, y, turn, ms - at);
    });
    strikes.forEach((strike, i) => {
      const age = ms - strike.at;
      if (age < 0) return;
      if (i > 0) jump(g, strikes[i - 1], strike, age, theme);
      const exile = { ...strike, x: strike.standX, y: strike.standY };
      const next = strikes[i + 1]?.at ?? strike.at + 230;
      if (ms >= next)
        stamp(g, { ...exile, body: ghost, alpha: 0.42 * (1 - clamp((ms - next) / 240)) });
      else
        stamp(g, {
          ...exile,
          body,
          steel: STEEL,
          alpha: strike === last ? 1 - clamp((age - 110) / 120) : 1,
        });
    });
    for (const strike of strikes) {
      const age = ms - strike.at;
      if (age >= 0 && age < 300) crescent(g, strike, age / 300, theme);
    }
    g.globalCompositeOperation = 'lighter';
    for (const spark of sparks) {
      spark.age += dt;
      if (spark.age > spark.life) continue;
      spark.vy += 0.0016 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      g.fillStyle = ink(theme.strong, 1 - spark.age / spark.life);
      g.fillRect(spark.x, spark.y, 2.4, 2.4);
    }
    g.globalCompositeOperation = 'source-over';
    if (kills) charges(g, strikes[kills - 1], kills, ms, clamp((ms - last.at - 120) / 260));
  });

  // The hero steps back while the exile is at work.
  const dark = last.at + 60;
  const length = dark + 340;
  const dim = animate(
    hero,
    { opacity: [1, 0.16, 0.16, 1], offset: [0, 180 / length, dark / length, 1] },
    { duration: length },
  );
  end = () => {
    stop();
    close();
    dim?.cancel();
  };
}

hero.addEventListener('pointerdown', () => end());
document.getElementById('cast').addEventListener('click', cast);
