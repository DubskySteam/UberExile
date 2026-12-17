// Putting a stash tab name together and measuring it.
import type { GameId } from '../game';
import { isTightMark } from './marks';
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

/**
 * Longest stash tab name the game accepts, `null` while unknown. 31 typed ASCII characters in
 * game (2026-12); how non-ASCII counts is not known, so `nameLength` stays conservative.
 */
export const NAME_MAX_LENGTH: Readonly<Record<GameId, number | null>> = { poe1: 31, poe2: 31 };
