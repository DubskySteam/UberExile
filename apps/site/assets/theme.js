// The six theme buttons. The pick stays in this browser (boot.js reads it on the next page).
import { openTheme } from './theme-portal.js';

const buttons = [...document.querySelectorAll('.themes button')];
const root = document.documentElement;
let picked = root.dataset.theme ?? 'ember';

function mark() {
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.theme === picked));
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    if (button.dataset.theme === picked) return;
    picked = button.dataset.theme;
    // It may run a moment later, so it takes whatever is picked by then.
    openTheme(button, () => {
      root.dataset.theme = picked;
      mark();
    });
    try {
      localStorage.setItem('theme', picked);
    } catch {
      // Storage is blocked: the theme lasts until the page is left.
    }
  });
}

mark();
