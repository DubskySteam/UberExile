// Display helpers for prices (shared by the popup and the page).

/** Chaos: whole numbers from 10 up, one decimal below, two below 1. */
export function formatChaos(n: number): string {
  if (n >= 10) return Math.round(n).toLocaleString('en-US');
  if (n >= 1) return n.toFixed(1).replace(/\.0$/, '');
  return n.toFixed(2);
}

/** Divine: two decimals below 10, one below 100, whole above. */
export function formatDivine(n: number): string {
  if (n >= 100) return Math.round(n).toLocaleString('en-US');
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2);
}
