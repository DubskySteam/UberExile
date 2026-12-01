import { isValidCharacterName } from '@uberexile/domain/chat';

/** Error text for a character name, or null when OK (empty = not set, allowed). */
export function characterNameError(name: string): string | null {
  const n = name.trim();
  if (n === '' || isValidCharacterName(n)) return null;
  return 'Not saved: letters and _ only, no spaces or digits.';
}
