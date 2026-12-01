// Price chart axis sizing: the Y axis is as wide as its longest label, not a fixed 56 px
// that cut "1,234.5 c" or wasted space on "3 c".

const MIN_PX = 32;
const MAX_PX = 96;

/** Width (px) that fits the longest label at the chart's 11 px font. */
export function yAxisWidth(labels: readonly string[], charPx = 6.6, padPx = 10): number {
  const longest = labels.reduce((n, l) => Math.max(n, l.length), 0);
  return Math.min(MAX_PX, Math.max(MIN_PX, Math.ceil(longest * charPx + padPx)));
}
