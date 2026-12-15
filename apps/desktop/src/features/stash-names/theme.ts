// The page's theme logic: which glyphs the settings stand for, and the names they produce.
import type { GameId } from '@uberexile/domain';
import {
  composeName,
  letterStyle,
  type MarkId,
  mark,
  markStatus,
  mirrorMark,
  styleStatus,
  THEMES,
  type Theme,
} from '@uberexile/domain/stash-names';
import type { StashNamesSettings } from './settings';

export type ThemeState = Pick<
  StashNamesSettings,
  'left' | 'right' | 'style' | 'mirror' | 'customLeft' | 'customRight'
>;

/** The right mark id in effect (the left one while mirroring). */
export const rightMarkId = (s: ThemeState): MarkId => (s.mirror ? s.left : s.right);

/** The literal glyphs before and after each name. */
export function resolveMarks(s: ThemeState): { left: string; right: string } {
  const left = s.customLeft || mark(s.left).left;
  if (s.mirror)
    return { left, right: s.customLeft ? mirrorMark(s.customLeft) : mark(s.left).right };
  return { left, right: s.customRight || mark(s.right).right };
}

export function tabNames(tabs: readonly string[], s: ThemeState): string[] {
  const { left, right } = resolveMarks(s);
  return tabs.map((t) => composeName(t, s.style, left, right));
}

/** The preset the settings match, or undefined once anything was changed by hand. */
export function activeTheme(s: ThemeState): Theme | undefined {
  if (s.customLeft || s.customRight) return undefined;
  const right = rightMarkId(s);
  return THEMES.find((t) => t.left === s.left && t.style === s.style && t.right === right);
}

export function applyTheme(t: Theme): ThemeState {
  return {
    left: t.left,
    style: t.style,
    right: t.right,
    mirror: t.left === t.right && t.left !== 'none',
    customLeft: '',
    customRight: '',
  };
}

/** One line on what may not show in game, or null when everything in use is known to work. */
export function glyphWarning(game: GameId, s: ThemeState): string | null {
  const style = letterStyle(s.style);
  const statuses = [styleStatus(game, s.style), markStatus(game, s.left)];
  if (!s.mirror) statuses.push(markStatus(game, s.right));
  if (statuses.includes('broken')) return 'Part of this theme does not show in game.';
  if (style.astral && statuses[0] !== 'tested') return `${style.label} may not render in game.`;
  if (s.customLeft || s.customRight) return 'Typed-in marks are not checked; test them in game.';
  if (statuses.includes('untested')) return 'Marks and letters are not tested in game yet.';
  return null;
}
