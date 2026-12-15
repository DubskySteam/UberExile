// Putting a stash tab name together, measuring it, and what is known about each glyph per game.
import type { GameId } from '../game';
import { isTightMark, type MarkId } from './marks';
import { type LetterStyleId, letterStyle } from './styles';

/**
 * Builds `<left> <styled text> <right>`. Marks are literal glyphs (a table mark or one the user
 * typed); brackets hug the text, other marks get a space. Empty text gives an empty name.
 */
export function composeName(text: string, style: LetterStyleId, left = '', right = ''): string {
  const body = letterStyle(style).apply(text.trim());
  if (!body) return '';
  const before = left ? left + (isTightMark(lastChar(left)) ? '' : ' ') : '';
  const after = right ? (isTightMark(firstChar(right)) ? '' : ' ') + right : '';
  return before + body + after;
}

const firstChar = (s: string): string => Array.from(s)[0] ?? '';
const lastChar = (s: string): string => {
  const chars = Array.from(s);
  return chars[chars.length - 1] ?? '';
};

/**
 * Length as the game most likely counts it: UTF-16 code units, so a letter outside the Basic
 * Multilingual Plane (bold, script, ...) counts 2. Not verified in game.
 */
export const nameLength = (name: string): number => name.length;

/** Longest stash tab name the game accepts, `null` while unknown. */
export const NAME_MAX_LENGTH: Readonly<Record<GameId, number | null>> = { poe1: null, poe2: null };

/** `tested`: shows in game. `untested`: nobody checked. `broken`: rejected or drawn as boxes. */
export type GlyphStatus = 'tested' | 'untested' | 'broken';

/**
 * In-game results per game. Anything not listed is untested; ASCII-only styles always work.
 * Fill this in from in-game checks, never from fancy-text websites.
 */
const STYLE_STATUS: Readonly<Record<GameId, Partial<Record<LetterStyleId, GlyphStatus>>>> = {
  poe1: {},
  poe2: {},
};
const MARK_STATUS: Readonly<Record<GameId, Partial<Record<MarkId, GlyphStatus>>>> = {
  poe1: {},
  poe2: {},
};

export function styleStatus(game: GameId, id: LetterStyleId): GlyphStatus {
  if (letterStyle(id).ascii) return 'tested';
  return STYLE_STATUS[game][id] ?? 'untested';
}

export function markStatus(game: GameId, id: MarkId): GlyphStatus {
  if (id === 'none') return 'tested';
  return MARK_STATUS[game][id] ?? 'untested';
}
