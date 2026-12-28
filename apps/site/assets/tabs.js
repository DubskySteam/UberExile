// Wires a tab list: click, arrow keys, Home and End. The panels stay in one grid cell and only
// change visibility (CSS), so a frame keeps its height when its tabs are switched.
export function tabs(list, onChange) {
  if (!list) return;
  const all = [...list.querySelectorAll('[role="tab"]')];
  const show = (index, focus) => {
    const next = (index + all.length) % all.length;
    all.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === next));
      tab.tabIndex = i === next ? 0 : -1;
      document
        .getElementById(tab.getAttribute('aria-controls'))
        ?.classList.toggle('is-active', i === next);
    });
    if (focus) all[next].focus();
    onChange?.(next);
  };
  const keys = { ArrowRight: (i) => i + 1, ArrowLeft: (i) => i - 1, Home: () => 0, End: () => -1 };
  all.forEach((tab, i) => {
    tab.addEventListener('click', () => show(i, false));
    tab.addEventListener('keydown', (event) => {
      if (!keys[event.key]) return;
      event.preventDefault();
      show(keys[event.key](i), true);
    });
  });
}
