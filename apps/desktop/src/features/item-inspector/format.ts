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

/** Change from the first to the last point, in percent; null with fewer than two usable points. */
export function changePercent(points: readonly { chaos: number }[]): number | null {
  const first = points[0]?.chaos;
  const last = points.at(-1)?.chaos;
  if (points.length < 2 || first === undefined || last === undefined || first <= 0) return null;
  return ((last - first) / first) * 100;
}
