// Symbols placed before and after a stash tab name, and the preset themes built from them.
import type { LetterStyleId } from './styles';

/** Frozen once shipped: stored in the user's settings. */
export const MARK_IDS = [
  'none',
  'star',
  'star-outline',
  'sparkle',
  'sparkle-outline',
  'diamond',
  'diamond-outline',
  'crown',
  'swords',
  'skull',
  'suit-diamond',
  'flourish',
  'lenticular',
  'corner-double',
  'corner',
  'white-square',
  'guillemet',
  'single-guillemet',
  'ornate',
  'bar',
  'double-line',
  'line',
  'bullet',
  'currency',
] as const;
export type MarkId = (typeof MARK_IDS)[number];

export interface Mark {
  id: MarkId;
  /** Before the name. */
  left: string;
  /** After the name; the mirror image of `left` for brackets. */
  right: string;
}

export const MARKS: readonly Mark[] = [
  { id: 'none', left: '', right: '' },
  { id: 'star', left: '★', right: '★' },
  { id: 'star-outline', left: '☆', right: '☆' },
  { id: 'sparkle', left: '✦', right: '✦' },
  { id: 'sparkle-outline', left: '✧', right: '✧' },
  { id: 'diamond', left: '◆', right: '◆' },
  { id: 'diamond-outline', left: '◇', right: '◇' },
  { id: 'crown', left: '♛', right: '♛' },
  { id: 'swords', left: '⚔', right: '⚔' },
  { id: 'skull', left: '☠', right: '☠' },
  { id: 'suit-diamond', left: '♦', right: '♦' },
  { id: 'flourish', left: '❖', right: '❖' },
  { id: 'lenticular', left: '【', right: '】' },
  { id: 'corner-double', left: '『', right: '』' },
  { id: 'corner', left: '「', right: '」' },
  { id: 'white-square', left: '⟦', right: '⟧' },
  { id: 'guillemet', left: '«', right: '»' },
  { id: 'single-guillemet', left: '‹', right: '›' },
  { id: 'ornate', left: '꧁', right: '꧂' },
  { id: 'bar', left: '┃', right: '┃' },
  { id: 'double-line', left: '═', right: '═' },
  { id: 'line', left: '─', right: '─' },
  { id: 'bullet', left: '•', right: '•' },
  { id: 'currency', left: '¤', right: '¤' },
];

export function mark(id: MarkId): Mark {
  const m = MARKS.find((x) => x.id === id);
  if (!m) throw new Error(`unknown mark ${id}`);
  return m;
}

/** Opening → closing glyph, for mirroring a typed-in mark. */
const PAIRS: Readonly<Record<string, string>> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '<': '>',
  ...Object.fromEntries(MARKS.filter((m) => m.left !== m.right).map((m) => [m.left, m.right])),
};
const CLOSERS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(PAIRS).map(([open, close]) => [close, open]),
);

/** The right-hand counterpart of a left mark: reversed, with brackets turned around (`꧁★` → `★꧂`). */
export function mirrorMark(left: string): string {
  return Array.from(left)
    .reverse()
    .map((ch) => PAIRS[ch] ?? CLOSERS[ch] ?? ch)
    .join('');
}

/** Brackets hug the name (`【Maps】`); every other mark is set off by a space (`★ Maps ★`). */
const TIGHT = new Set(Array.from('()[]{}<>【】『』「」⟦⟧'));
export const isTightMark = (glyph: string): boolean => TIGHT.has(glyph);

/** Longest typed-in mark, in characters. */
export const CUSTOM_MARK_MAX = 4;

/** A typed-in mark: no control characters or line breaks, trimmed, at most `CUSTOM_MARK_MAX`. */
export function cleanCustomMark(input: string): string {
  return Array.from(input.replace(/\p{Cc}/gu, '').trim())
    .slice(0, CUSTOM_MARK_MAX)
    .join('');
}

export interface Theme {
  id: string;
  label: string;
  left: MarkId;
  style: LetterStyleId;
  right: MarkId;
}

/** Starting points on the page; picking one fills in the marks and letters. */
export const THEMES: readonly Theme[] = [
  { id: 'royal', label: 'Royal', left: 'crown', style: 'small-caps', right: 'none' },
  { id: 'crest', label: 'Crest', left: 'lenticular', style: 'fullwidth', right: 'lenticular' },
  { id: 'orb', label: 'Orb', left: 'diamond', style: 'circled', right: 'none' },
  { id: 'line', label: 'Line', left: 'bar', style: 'upper', right: 'none' },
  { id: 'arcane', label: 'Arcane', left: 'sparkle', style: 'bold-script', right: 'sparkle' },
  { id: 'blade', label: 'Blade', left: 'swords', style: 'sans-bold', right: 'none' },
];
