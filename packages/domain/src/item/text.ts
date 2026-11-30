import { SECTION_SEPARATOR } from './keywords';
import type { ParsedItem } from './types';

/**
 * Item text rebuilt from its sections: `parseItem(itemToText(i), i.game)` gives `i`
 * back, since every parsed field comes from `sections`. Used to store an item compactly and
 * re-parse it later (so parser fixes apply to stored items too).
 */
export function itemToText(item: Pick<ParsedItem, 'sections'>): string {
  return item.sections.map((s) => s.join('\n')).join(`\n${SECTION_SEPARATOR}\n`);
}
