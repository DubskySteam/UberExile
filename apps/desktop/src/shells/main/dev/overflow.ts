// Page-fit check: how far the main scroll area overflows, for the DEV-only badge and the
// Playwright page checks (e2e/), which load this file in Node: keep it free of imports.

export interface ScrollBox {
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
}

export interface Overflow {
  /** px hidden below / to the right; 0 = fits. */
  down: number;
  right: number;
}

/** null when the page fits. 1 px of slack absorbs sub-pixel rounding. */
export function overflowOf(box: ScrollBox): Overflow | null {
  const down = Math.max(0, box.scrollHeight - box.clientHeight);
  const right = Math.max(0, box.scrollWidth - box.clientWidth);
  return down > 1 || right > 1 ? { down: down > 1 ? down : 0, right: right > 1 ? right : 0 } : null;
}

export function overflowLabel({ down, right }: Overflow): string {
  const parts = [down > 0 && `↓ ${down} px`, right > 0 && `→ ${right} px`].filter(Boolean);
  return `overflows ${parts.join(' ')}`;
}
