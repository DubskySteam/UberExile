// Embers drifting up behind the credits, in the colours of the picked theme. Scrolling stirs them
// (the bigger, nearer ones move more). Each ember is a pre-rendered glow sprite: canvas shadowBlur
// per dot was the slowest part of the page. Off for reduced motion; paused while the tab is hidden.
const canvas = document.querySelector('canvas.embers');
const ctx = canvas?.getContext('2d');

if (ctx && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // The theme's two accents, as the page shows them now.
  const theme = getComputedStyle(document.documentElement);
  const COLORS = ['--accent-strong', '--accent'].map((name) =>
    theme
      .getPropertyValue(name)
      .match(/[0-9a-f]{2}/gi)
      .map((c) => Number.parseInt(c, 16))
      .join(','),
  );
  let w = 0;
  let h = 0;
  let embers = [];
  let running = false;
  let lastScroll = scrollY;

  // One soft glow per colour, drawn once and stamped for every ember.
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
    requestAnimationFrame(frame);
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
}
