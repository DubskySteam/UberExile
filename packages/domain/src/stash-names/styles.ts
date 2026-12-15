// Letter styles for stash tab names: plain ASCII letters swapped for look-alike Unicode letters.
// Which of these the game font can draw is not known yet; see `status.ts`.

/** Frozen once shipped: stored in the user's settings. */
export const LETTER_STYLE_IDS = [
  'plain',
  'small-caps',
  'fullwidth',
  'circled',
  'upper',
  'bold',
  'bold-script',
  'blackletter',
  'sans-bold',
  'monospace',
  'boxed',
] as const;
export type LetterStyleId = (typeof LETTER_STYLE_IDS)[number];

export interface LetterStyle {
  id: LetterStyleId;
  label: string;
  /**
   * Uses characters outside the Basic Multilingual Plane (two UTF-16 units each). Those are the
   * most likely to be missing from a game font.
   */
  astral: boolean;
  /** Output is plain ASCII whenever the input is. */
  ascii: boolean;
  apply(text: string): string;
}

// Small capitals have no q or x; ǫ is the usual stand-in for q, x stays x.
const SMALL_CAPS = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';

const A = 65;
const Z = 90;
const a = 97;
const z = 122;
const ZERO = 48;
const NINE = 57;

/** Maps A-Z, a-z (and 0-9 when `digits` is given) onto consecutive code point runs. */
function offsets(upper: number, lower: number, digits?: number): (text: string) => string {
  return (text) =>
    Array.from(text, (ch) => {
      const c = ch.codePointAt(0) ?? 0;
      if (c >= A && c <= Z) return String.fromCodePoint(upper + c - A);
      if (c >= a && c <= z) return String.fromCodePoint(lower + c - a);
      if (digits !== undefined && c >= ZERO && c <= NINE)
        return String.fromCodePoint(digits + c - ZERO);
      return ch;
    }).join('');
}

function smallCaps(text: string): string {
  return Array.from(text.toLowerCase(), (ch) => {
    const c = ch.charCodeAt(0);
    return c >= a && c <= z ? (SMALL_CAPS[c - a] ?? ch) : ch;
  }).join('');
}

/** Printable ASCII (except space) to its fullwidth form, U+FF01-U+FF5E. */
function fullwidth(text: string): string {
  return Array.from(text, (ch) => {
    const c = ch.charCodeAt(0);
    return c >= 0x21 && c <= 0x7e ? String.fromCharCode(c + 0xfee0) : ch;
  }).join('');
}

/**
 * Regional indicator letters (U+1F1E6-U+1F1FF), drawn as a letter on a coloured square on
 * Windows. Both cases map to the same letter. Two in a row can form a flag where the font has
 * one (Windows has none).
 */
function boxed(text: string): string {
  return Array.from(text.toUpperCase(), (ch) => {
    const c = ch.charCodeAt(0);
    return c >= A && c <= Z ? String.fromCodePoint(0x1f1e6 + c - A) : ch;
  }).join('');
}

/** Ⓐ-Ⓩ, ⓐ-ⓩ, ①-⑨ and ⓪. */
function circled(text: string): string {
  const letters = offsets(0x24b6, 0x24d0)(text);
  return Array.from(letters, (ch) => {
    const c = ch.charCodeAt(0);
    if (c === ZERO) return '⓪';
    return c > ZERO && c <= NINE ? String.fromCharCode(0x2460 + c - ZERO - 1) : ch;
  }).join('');
}

export const LETTER_STYLES: readonly LetterStyle[] = [
  { id: 'plain', label: 'Plain', astral: false, ascii: true, apply: (t) => t },
  { id: 'small-caps', label: 'Small caps', astral: false, ascii: false, apply: smallCaps },
  { id: 'fullwidth', label: 'Fullwidth', astral: false, ascii: false, apply: fullwidth },
  { id: 'circled', label: 'Circled', astral: false, ascii: false, apply: circled },
  // toUpperCase can lengthen non-ASCII text (ß → SS); ASCII stays ASCII.
  { id: 'upper', label: 'Upper case', astral: false, ascii: true, apply: (t) => t.toUpperCase() },
  // Mathematical Alphanumeric Symbols (U+1D400 block).
  {
    id: 'bold',
    label: 'Bold serif',
    astral: true,
    ascii: false,
    apply: offsets(0x1d400, 0x1d41a, 0x1d7ce),
  },
  {
    id: 'bold-script',
    label: 'Bold script',
    astral: true,
    ascii: false,
    apply: offsets(0x1d4d0, 0x1d4ea),
  },
  {
    id: 'blackletter',
    label: 'Blackletter',
    astral: true,
    ascii: false,
    apply: offsets(0x1d56c, 0x1d586),
  },
  {
    id: 'sans-bold',
    label: 'Sans bold',
    astral: true,
    ascii: false,
    apply: offsets(0x1d5d4, 0x1d5ee, 0x1d7ec),
  },
  {
    id: 'monospace',
    label: 'Monospace',
    astral: true,
    ascii: false,
    apply: offsets(0x1d670, 0x1d68a, 0x1d7f6),
  },
  { id: 'boxed', label: 'Boxed', astral: true, ascii: false, apply: boxed },
];

export function letterStyle(id: LetterStyleId): LetterStyle {
  const style = LETTER_STYLES.find((s) => s.id === id);
  if (!style) throw new Error(`unknown letter style ${id}`);
  return style;
}
