// The one line beside "Copy next": a name that is too long first, then what may not show in game,
// else that the names fit and how long the longest one is.
import type { GameId } from '@uberexile/domain';
import { NAME_MAX_LENGTH, nameLength } from '@uberexile/domain/stash-names';
import { glyphWarning, type ThemeState } from './theme';

export function stashInsight(
  game: GameId,
  names: readonly string[],
  theme: ThemeState,
): string | null {
  const named = names.filter(Boolean);
  const [first] = named;
  if (first === undefined) return null;
  const max = NAME_MAX_LENGTH[game];
  const longest = named.reduce((a, b) => (nameLength(b) > nameLength(a) ? b : a), first);
  const len = nameLength(longest);
  if (max !== null && len > max) {
    const over = named.filter((n) => nameLength(n) > max).length;
    return over === 1
      ? `${longest} uses ${len} of ${max} characters: shorten it.`
      : `${over} names are over ${max} characters. The longest, ${longest}, uses ${len}.`;
  }
  const warning = glyphWarning(game, theme);
  if (warning) return warning;
  if (max === null) return `The longest name, ${longest}, uses ${len} characters.`;
  if (named.length === 1) return `The name fits: it uses ${len} of ${max} characters.`;
  return `All ${named.length} names fit. The longest, ${longest}, uses ${len} of ${max} characters.`;
}
