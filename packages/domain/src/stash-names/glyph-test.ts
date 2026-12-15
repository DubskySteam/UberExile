// Numbered glyph samples to paste into a stash tab name in game. The player reports the numbers
// that don't show, and those go into the status tables in `status.ts`.
import type { GameId } from '../game';
import { MARKS, type MarkId } from './marks';
import { markStatus, styleStatus } from './status';
import { type LetterStyleId, letterStyle } from './styles';

export interface GlyphTestItem {
  /** Stable: the same number always means the same sample, whatever was checked already. */
  n: number;
  label: string;
  sample: string;
  mark?: MarkId;
  style?: LetterStyleId;
}

/** Letter samples: each style's letters split into short runs so a failure points at a few. */
const STYLE_SAMPLES: readonly (readonly [LetterStyleId, string])[] = [
  ['small-caps', 'abcdefg'],
  ['small-caps', 'hijklmn'],
  ['small-caps', 'opqrstu'],
  ['small-caps', 'vwxyz'],
  ['fullwidth', 'Az09!'],
  ['circled', 'Az10'],
  ['bold', 'Az'],
  ['bold-script', 'Az'],
  ['blackletter', 'Az'],
  ['sans-bold', 'Az'],
  ['monospace', 'Az'],
];

export const GLYPH_TEST_ITEMS: readonly GlyphTestItem[] = [
  ...MARKS.filter((m) => m.id !== 'none').map((m) => ({
    label: `Mark ${m.id}`,
    sample: m.left === m.right ? m.left : m.left + m.right,
    mark: m.id,
  })),
  ...STYLE_SAMPLES.map(([style, text]) => ({
    label: `${letterStyle(style).label} ${text}`,
    sample: letterStyle(style).apply(text),
    style,
  })),
].map((item, i) => ({ n: i + 1, ...item }));

const untested = (game: GameId, item: GlyphTestItem): boolean =>
  item.mark !== undefined
    ? markStatus(game, item.mark) === 'untested'
    : item.style !== undefined && styleStatus(game, item.style) === 'untested';

export interface GlyphTestRow {
  /** What to paste: `1★ 2☆ 3✦`. */
  text: string;
  items: GlyphTestItem[];
}

/**
 * The samples still untested in `game`, packed into rows of at most `maxLength` UTF-16 units
 * (the tab name limit is unknown, so rows stay short). An item longer than that gets a row alone.
 */
export function glyphTestRows(game: GameId, maxLength = 20): GlyphTestRow[] {
  const rows: GlyphTestRow[] = [];
  for (const item of GLYPH_TEST_ITEMS.filter((it) => untested(game, it))) {
    const part = `${item.n}${item.sample}`;
    const last = rows[rows.length - 1];
    if (last && last.text.length + 1 + part.length <= maxLength) {
      last.text += ` ${part}`;
      last.items.push(item);
    } else {
      rows.push({ text: part, items: [item] });
    }
  }
  return rows;
}
