// What is known about each glyph per game, from in-game checks (never from fancy-text websites).
import type { GameId } from '../game';
import { MARKS, type Mark, type MarkId, THEMES, type Theme } from './marks';
import { LETTER_STYLES, type LetterStyle, type LetterStyleId, letterStyle } from './styles';

/** `tested`: shows in game. `untested`: nobody checked. `broken`: rejected or not drawn. */
export type GlyphStatus = 'tested' | 'untested' | 'broken';

// Anything not listed is untested; ASCII-only styles and "no mark" always work.
const STYLE_STATUS: Readonly<Record<GameId, Partial<Record<LetterStyleId, GlyphStatus>>>> = {
  poe1: {},
  // Checked in game with the glyph test, 2026-12. Mathematical letters (U+1D400 block) don't show.
  poe2: {
    'small-caps': 'tested',
    fullwidth: 'tested',
    circled: 'tested',
    bold: 'broken',
    'bold-script': 'broken',
    blackletter: 'broken',
    'sans-bold': 'broken',
    monospace: 'broken',
  },
};
const MARK_STATUS: Readonly<Record<GameId, Partial<Record<MarkId, GlyphStatus>>>> = {
  poe1: {},
  // Checked in game with the glyph test, 2026-12: every mark shows except ⚔ and ⟦ ⟧.
  poe2: {
    ...Object.fromEntries(MARKS.map((m) => [m.id, 'tested' as const])),
    swords: 'broken',
    'white-square': 'broken',
  },
};

export function styleStatus(game: GameId, id: LetterStyleId): GlyphStatus {
  if (letterStyle(id).ascii) return 'tested';
  return STYLE_STATUS[game][id] ?? 'untested';
}

export function markStatus(game: GameId, id: MarkId): GlyphStatus {
  if (id === 'none') return 'tested';
  return MARK_STATUS[game][id] ?? 'untested';
}

/** Letter styles worth offering in `game` (everything not known to be broken). */
export const usableStyles = (game: GameId): LetterStyle[] =>
  LETTER_STYLES.filter((s) => styleStatus(game, s.id) !== 'broken');

export const usableMarks = (game: GameId): Mark[] =>
  MARKS.filter((m) => markStatus(game, m.id) !== 'broken');

/** Themes whose marks and letters are all usable in `game`. */
export const usableThemes = (game: GameId): Theme[] =>
  THEMES.filter(
    (t) =>
      styleStatus(game, t.style) !== 'broken' &&
      markStatus(game, t.left) !== 'broken' &&
      markStatus(game, t.right) !== 'broken',
  );
