// Home hero: a slow parallax as the hero scrolls away (--p, 0..1, read by hero-stage.css and
// scroll-cue.css), and a ring of sparks from the page embers when the item tooltip lands in the
// load sequence. Both are off for reduced motion, where the hero is shown in its final state.
const hero = document.querySelector('[data-hero]');

if (hero && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let frame = 0;
  let visible = true;
  let height = hero.offsetHeight; // read once (and on resize), not on every scroll frame

  const update = () => {
    frame = 0;
    const p = Math.min(1, Math.max(0, scrollY / height));
    hero.style.setProperty('--p', p.toFixed(3));
  };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  }).observe(hero);

  addEventListener(
    'scroll',
    () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    height = hero.offsetHeight;
    update();
  });
  update();

  const item = hero.querySelector('.item');
  item?.addEventListener('animationend', (e) => {
    if (e.target !== item) return;
    const r = item.getBoundingClientRect();
    document.dispatchEvent(
      new CustomEvent('embers:burst', {
        detail: { left: r.left, top: r.top, width: r.width, height: r.height },
      }),
    );
  });
}
