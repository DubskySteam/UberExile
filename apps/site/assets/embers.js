// Embers drifting up behind the whole page. Scrolling stirs them (the bigger, nearer ones move
// more), and the 'embers:burst' event throws a ring of sparks around a rectangle (deck.js sends it
// when a card lands). 'embers:hold' (true/false) halves the frame rate while a card is in flight,
// so the flight gets the frames. Each ember is a pre-rendered glow sprite: canvas shadowBlur per
// dot was the slowest part of the page. Off for reduced motion; paused while the tab is hidden.
const canvas = document.querySelector('canvas.embers');
const ctx = canvas?.getContext('2d');

if (ctx && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const COLORS = ['226,191,112', '199,119,58', '232,150,80'];
  let w = 0;
  let h = 0;
  let embers = [];
  let sparks = [];
  let running = false;
  let hold = false;
  let odd = false;
  let lastScroll = scrollY;

  // One soft glow per colour, drawn once and stamped for every ember and spark.
  const SPRITE = 64;
  const sprites = Object.fromEntries(
    COLORS.map((c) => {
      const s = document.createElement('canvas');
      s.width = s.height = SPRITE;
      const g = s.getContext('2d');
      const grad = g.createRadialGradient(
        SPRITE / 2,
        SPRITE / 2,
        0,
        SPRITE / 2,
        SPRITE / 2,
        SPRITE / 2,
      );
      grad.addColorStop(0, `rgba(${c},1)`);
      grad.addColorStop(0.12, `rgba(${c},0.95)`);
      grad.addColorStop(0.3, `rgba(${c},0.35)`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, SPRITE, SPRITE);
      return [c, s];
    }),
  );

  const spawn = (y) => ({
    x: Math.random() * w,
    y,
    r: 0.6 + Math.random() * 1.6,
    vy: 0.15 + Math.random() * 0.45,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.004 + Math.random() * 0.01,
    life: 0.35 + Math.random() * 0.6,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  });

  // Keeps the embers already flying when the window (or a mobile toolbar) resizes.
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(110, Math.round((w * h) / 22000));
    embers = embers.slice(0, count);
    while (embers.length < count) embers.push(spawn(Math.random() * h));
  };

  // The sprite's bright core is about an eighth of its size, so it is drawn 8r wide.
  const dot = (x, y, r, color, alpha) => {
    if (alpha <= 0.005) return;
    ctx.globalAlpha = Math.min(1, alpha);
    const d = r * 8;
    ctx.drawImage(sprites[color], x - d / 2, y - d / 2, d, d);
  };

  const frame = () => {
    if (!running) return;
    odd = !odd;
    if (hold && odd) {
      requestAnimationFrame(frame);
      return;
    }
    // Capped, so a jump to an anchor doesn't send every ember round at once.
    const scrolled = Math.max(-40, Math.min(40, scrollY - lastScroll));
    lastScroll = scrollY;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    for (const e of embers) {
      e.y -= e.vy + scrolled * (0.08 + e.r * 0.12);
      e.sway += e.swaySpeed;
      if (e.y < -10) Object.assign(e, spawn(h + 10));
      else if (e.y > h + 10) Object.assign(e, spawn(-10));
      const fade = Math.min(1, Math.max(0, e.y) / (h * 0.9)); // fade out towards the top
      const flicker = 0.75 + Math.sin(e.sway * 3) * 0.25;
      dot(e.x + Math.sin(e.sway) * 14, e.y, e.r, e.color, e.life * fade * flicker);
    }
    for (const s of sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.95;
      s.vy = s.vy * 0.95 - 0.04; // they slow down and start to rise
      s.life -= s.decay;
      if (s.life > 0) dot(s.x, s.y, s.r, s.color, s.life);
    }
    sparks = sparks.filter((s) => s.life > 0);
    requestAnimationFrame(frame);
  };

  const burst = ({ left, top, width, height }) => {
    const cx = left + width / 2;
    const cy = top + height / 2;
    for (let i = 0; i < 40; i++) {
      // A random point on the rectangle's edge, thrown outwards from the centre.
      const t = Math.random();
      const side = Math.floor(Math.random() * 4);
      const x = side === 1 ? left + width : side === 3 ? left : left + t * width;
      const y = side === 0 ? top : side === 2 ? top + height : top + t * height;
      const len = Math.hypot(x - cx, y - cy) || 1;
      const speed = 1.5 + Math.random() * 3.5;
      sparks.push({
        x,
        y,
        vx: ((x - cx) / len) * speed,
        vy: ((y - cy) / len) * speed - 0.5,
        r: 0.7 + Math.random() * 1.4,
        life: 0.8 + Math.random() * 0.2,
        decay: 0.012 + Math.random() * 0.02,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }
  };

  const update = () => {
    const should = !document.hidden;
    if (should && !running) {
      running = true;
      lastScroll = scrollY;
      requestAnimationFrame(frame);
    } else if (!should) {
      running = false;
    }
  };

  resize();
  update();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  document.addEventListener('embers:burst', (e) => burst(e.detail));
  document.addEventListener('embers:hold', (e) => {
    hold = Boolean(e.detail);
  });
}
