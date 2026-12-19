// SVG drawing helpers for export images. Pure strings, no DOM, so they snapshot-test. Plain
// shapes and text only (no foreignObject), so the canvas that draws them stays untainted.
import type { ExportTheme } from '@/core/export/main';
import type { TextPart, Tone } from './spec';

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toneColor(theme: ExportTheme, tone: Tone = 'text'): string {
  return {
    text: theme.text,
    muted: theme.muted,
    accent: theme.accentStrong,
    success: theme.success,
    danger: theme.danger,
    chaos: theme.chaos,
    divine: theme.divine,
  }[tone];
}

/** Rough text width: average glyph ≈ 0.55 em, 0.62 em for bold digits and capitals. */
export const textWidth = (text: string, size: number, bold = false): number =>
  text.length * size * (bold ? 0.6 : 0.53);

/** Cuts `text` with an ellipsis so it fits about `max` px. */
export function clip(text: string, max: number, size: number, bold = false): string {
  if (textWidth(text, size, bold) <= max) return text;
  const chars = Math.max(1, Math.floor(max / (size * (bold ? 0.6 : 0.53))) - 1);
  return `${text.slice(0, chars).trimEnd()}…`;
}

export interface TextOpts {
  size: number;
  color: string;
  weight?: number;
  anchor?: 'start' | 'middle' | 'end';
  /** CSS class: `t` (title font) or `s` (body font, default). */
  font?: 't' | 's' | 'm';
  spacing?: number;
  upper?: boolean;
}

/** One line of text with its baseline at `y`. */
export function text(x: number, y: number, value: string, o: TextOpts): string {
  const attrs = [
    `x="${r(x)}"`,
    `y="${r(y)}"`,
    `class="${o.font ?? 's'}"`,
    `font-size="${o.size}"`,
    `fill="${o.color}"`,
    o.weight ? `font-weight="${o.weight}"` : '',
    o.anchor && o.anchor !== 'start' ? `text-anchor="${o.anchor}"` : '',
    o.spacing ? `letter-spacing="${o.spacing}"` : '',
  ].filter(Boolean);
  return `<text ${attrs.join(' ')}>${esc(o.upper ? value.toUpperCase() : value)}</text>`;
}

/** Text made of coloured parts on one line. */
export function parts(
  x: number,
  y: number,
  items: readonly TextPart[],
  theme: ExportTheme,
  o: Omit<TextOpts, 'color'>,
): string {
  const spans = items
    .map((p) => `<tspan fill="${toneColor(theme, p.tone)}">${esc(p.text)}</tspan>`)
    .join('');
  const anchor = o.anchor && o.anchor !== 'start' ? ` text-anchor="${o.anchor}"` : '';
  const weight = o.weight ? ` font-weight="${o.weight}"` : '';
  return `<text x="${r(x)}" y="${r(y)}" class="${o.font ?? 's'}" font-size="${o.size}"${weight}${anchor}>${spans}</text>`;
}

export function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  o: { fill?: string; stroke?: string; radius?: number },
): string {
  const fill = o.fill ?? 'none';
  const stroke = o.stroke ? ` stroke="${o.stroke}" stroke-width="1"` : '';
  const radius = o.radius ? ` rx="${o.radius}"` : '';
  return `<rect x="${r(x)}" y="${r(y)}" width="${r(Math.max(0, w))}" height="${r(Math.max(0, h))}" fill="${fill}"${stroke}${radius}/>`;
}

export function line(x1: number, y1: number, x2: number, y2: number, color: string): string {
  return `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${color}" stroke-width="1"/>`;
}

/** Rounds to 0.1 px so snapshots stay readable. */
function r(n: number): string {
  return String(Math.round(n * 10) / 10);
}
