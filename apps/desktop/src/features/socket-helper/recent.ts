// The page's recent items and how the page names an input: "Str and Int base", "3 red, 1 green".
import type { ChromaticInput } from '@uberexile/domain/sockets';
import { MAX_RECENT, type RecentItem } from './settings';

/** "Str and Int", "Dex", "No attribute" for an item without requirements. */
export function attributeBase({ str, dex, int }: ChromaticInput['requirements']): string {
  const names = [str > 0 && 'Str', dex > 0 && 'Dex', int > 0 && 'Int'].filter(
    (n): n is string => !!n,
  );
  const last = names.pop();
  if (!last) return 'No attribute';
  return names.length === 0 ? last : `${names.join(', ')} and ${last}`;
}

/** "3 red, 1 green, 2 blue", skipping colours not wanted; "no colour" when none is. */
export function coloursText({ red, green, blue }: ChromaticInput['desired']): string {
  const parts = [
    red > 0 && `${red} red`,
    green > 0 && `${green} green`,
    blue > 0 && `${blue} blue`,
  ];
  return parts.filter(Boolean).join(', ') || 'no colour';
}

/** The second line of a recent item: "Str and Int · 3 red, 1 green, 2 blue". */
export const recentSummary = (r: RecentItem) =>
  `${attributeBase(r.input.requirements)} · ${coloursText(r.input.desired)}`;

const sameItem = (a: RecentItem, b: RecentItem) =>
  a.name === b.name &&
  a.input.socketCount === b.input.socketCount &&
  JSON.stringify(a.input.requirements) === JSON.stringify(b.input.requirements);

/** A pasted item goes first; the same item pasted again replaces its older entry. */
export function addRecent(list: readonly RecentItem[], item: RecentItem): RecentItem[] {
  return [item, ...list.filter((r) => !sameItem(r, item))].slice(0, MAX_RECENT);
}

/** The picked item follows the page's edits, so it comes back with the colours last wanted. */
export function updateRecent(
  list: readonly RecentItem[],
  id: string,
  input: ChromaticInput,
): RecentItem[] {
  return list.map((r) => (r.id === id ? { ...r, input } : r));
}
