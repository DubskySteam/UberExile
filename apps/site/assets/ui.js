// Page behaviour shared by all pages: reveal on scroll and tab switchers (tools deck, credits
// tree). Pages stay usable without JS (html.js gates the hidden states).
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function onceVisible(el, fn, threshold = 0.2) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        fn(e.target);
      }
    },
    { threshold },
  );
  io.observe(el);
}

function setupReveal() {
  for (const el of document.querySelectorAll('[data-reveal]')) {
    onceVisible(el, (t) => t.classList.add('is-in'));
  }
}

/**
 * Tablist whose tabs activate on hover, focus, click and arrow keys; optional autoplay.
 * `data-activate="click"` leaves hover out, so pointing at a tab only highlights it.
 */
function setupSwitcher(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
  let index = Math.max(
    0,
    tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'),
  );
  let timer = 0;

  const activate = (i, focus = false) => {
    index = (i + tabs.length) % tabs.length;
    tabs.forEach((t, n) => {
      const on = n === index;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panelOf(t)?.classList.toggle('is-active', on);
    });
    if (focus) tabs[index].focus();
    root.dispatchEvent(new CustomEvent('switch', { detail: tabs[index] }));
  };

  const stop = () => {
    clearInterval(timer);
    timer = 0;
    root.classList.remove('is-playing');
  };

  const restartProgress = () => {
    root.classList.remove('is-playing');
    void root.offsetWidth; // restart the CSS progress animation
    root.classList.add('is-playing');
  };

  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener('click', () => {
      stop();
      activate(i);
    });
    // Pointing at a tab pauses autoplay; it also switches, unless only a click should.
    tab.addEventListener('pointerenter', () => {
      stop();
      if (root.dataset.activate !== 'click') activate(i);
    });
    tab.addEventListener('focus', () => {
      if (index !== i) activate(i);
    });
  }
  root.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    stop();
    if (e.key === 'Home') activate(0, true);
    else if (e.key === 'End') activate(tabs.length - 1, true);
    else activate(index + step, true);
  });

  // Reading a panel (or zooming its screenshot) pauses autoplay, like hovering a tab does.
  for (const panel of tabs.map(panelOf)) panel?.addEventListener('pointerenter', stop);

  activate(index);

  const every = Number(root.dataset.autoplay);
  if (!every || reducedMotion) return;
  root.style.setProperty('--autoplay', `${every}ms`);
  onceVisible(root, () => {
    restartProgress();
    timer = setInterval(() => {
      activate(index + 1);
      restartProgress();
    }, every);
  });
}

setupReveal();
for (const root of document.querySelectorAll('[data-switcher]')) setupSwitcher(root);
