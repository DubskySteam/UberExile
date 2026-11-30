export interface AtLeastOptions {
  /**
   * Pattern for one digit. `.` (default) is shorter and safe when both sides of the number are
   * fixed (e.g. `\+N%`); use `\d` when the left side is open (e.g. `N% increased`).
   */
  digit?: '.' | '\\d';
  /** Longest number to match (1-3 digits, default 3). */
  maxDigits?: 1 | 2 | 3;
}

/**
 * Regex group matching any integer >= n written right before a fixed suffix (e.g. `%`).
 * The left side needs no anchor: a digit suffix of a number is never larger than the number.
 */
export function atLeast(n: number, opts: AtLeastOptions = {}): string {
  const digit = opts.digit ?? '.';
  const maxDigits = opts.maxDigits ?? 3;
  const d = String(n);
  if (!Number.isInteger(n) || n < 1 || d.length > maxDigits) {
    throw new Error(`atLeast: out of range ${n}`);
  }
  const alts: string[] = [];
  for (let len = maxDigits; len > d.length; len--) alts.push(`[1-9]${digit.repeat(len - 1)}`);
  const group = () => (alts.length === 1 ? (alts[0] ?? '') : `(${alts.join('|')})`);
  for (let i = 0; i < d.length; i++) {
    if (i > 0 && /^0+$/.test(d.slice(i))) {
      // n = x00: "x.." covers x00..x99, so n itself needs no own alternative.
      alts.push(`${d.slice(0, i)}${digit.repeat(d.length - i)}`);
      return group();
    }
    const prefix = d.slice(0, i);
    const rest = digit.repeat(d.length - i - 1);
    const x = Number(d[i]);
    const last = i === d.length - 1;
    // Last digit: [x-9] also covers n itself. Earlier digits: strictly greater, any rest.
    const lo = last ? x : x + 1;
    if (lo <= 9) alts.push(`${prefix}${lo === 9 ? '9' : `[${lo}-9]`}${rest}`);
  }
  return group();
}
