import type { GameId } from '../game';
import { ITEM_KEYWORDS, RARITY_VALUES, SECTION_SEPARATOR } from './keywords';
import { readExtras } from './modifiers';
import { readProperties } from './properties';
import type { ItemRarity, ParsedItem } from './types';

const BOM = String.fromCharCode(0xfeff);

function stripBom(text: string): string {
  return text.startsWith(BOM) ? text.slice(1) : text;
}

/** Strips BOM, normalises CRLF/CR to LF and splits into `--------` sections of trimmed, non-empty lines. */
export function splitSections(text: string): string[][] {
  const lines = stripBom(text).replace(/\r\n?/g, '\n').split('\n');
  const sections: string[][] = [[]];
  for (const raw of lines) {
    const line = raw.trim();
    if (line === SECTION_SEPARATOR) sections.push([]);
    else if (line.length > 0) sections[sections.length - 1]?.push(line);
  }
  return sections.filter((s) => s.length > 0);
}

function valueAfter(line: string, keyword: string): string | null {
  return line.startsWith(keyword) ? line.slice(keyword.length).trim() : null;
}

interface Header {
  itemClass: string | null;
  rarity: ItemRarity | null;
  name: string | null;
  baseType: string;
}

function readHeader(lines: string[]): Header | null {
  let itemClass: string | null = null;
  let rarityText: string | null = null;
  const rest: string[] = [];
  for (const line of lines) {
    const cls = valueAfter(line, ITEM_KEYWORDS.itemClass);
    const rar = valueAfter(line, ITEM_KEYWORDS.rarity);
    if (cls !== null && itemClass === null) itemClass = cls;
    else if (rar !== null && rarityText === null) rarityText = rar;
    else rest.push(line);
  }
  // `Rarity:` is the marker that this is item text at all.
  if (rarityText === null) return null;
  // Name (rare/unique) is the first leftover line, base type the last; extra lines are ignored.
  const baseType = rest[rest.length - 1];
  if (baseType === undefined) return null;
  return {
    itemClass,
    rarity: RARITY_VALUES[rarityText] ?? null,
    name: rest.length >= 2 ? (rest[0] ?? null) : null,
    baseType,
  };
}

/** Parses clipboard item text. Returns null when the text is not an item. */
export function parseItem(text: string, game: GameId): ParsedItem | null {
  const sections = splitSections(text);
  const first = sections[0];
  if (!first) return null;
  const header = readHeader(first);
  if (!header) return null;
  return {
    game,
    ...header,
    ...readProperties(sections.slice(1), header.rarity),
    ...readExtras(sections.slice(1), header.rarity),
    sections,
  };
}
