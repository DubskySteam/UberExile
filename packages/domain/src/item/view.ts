import {
  DESCRIPTION_PREFIXES,
  FLAG_LINES,
  ITEM_KEYWORDS as K,
  MOD_SOURCE_TAGS,
  NO_MODIFIER_RARITIES,
} from './keywords';
import type { ItemModifier, ItemRarity, ModifierSource, ParsedItem, SocketGroup } from './types';

// ParsedItem → tooltip-style display blocks (in-game section order). Pure, no styling.

export interface ViewProperty {
  /** `Armour` in `Armour: 1022`; null for a plain line (e.g. gem tags `Spell, Lightning`). */
  label: string | null;
  value: string;
  /** `(augmented)` in the clipboard text: the game shows these values in blue. */
  augmented: boolean;
}

export type ModGroup = 'enchant' | 'implicit' | 'explicit';

export type ViewBlock =
  | { kind: 'properties'; lines: ViewProperty[] }
  /** Currency / gem / card text (not usage hints like `Right click ...`). */
  | { kind: 'description'; lines: string[] }
  | { kind: 'requirements'; text: string }
  | { kind: 'sockets'; groups: SocketGroup[] }
  | { kind: 'itemLevel'; value: number }
  | { kind: 'mods'; group: ModGroup; mods: ItemModifier[] }
  | { kind: 'flags'; flags: string[] }
  | { kind: 'note'; text: string };

export interface ItemView {
  rarity: ItemRarity | null;
  /** Name line (rare/unique), else null. */
  name: string | null;
  baseType: string;
  itemClass: string | null;
  blocks: ViewBlock[];
}

/** Section lines with these keywords get their own block (or are covered by another field). */
const OWN_BLOCK_KEYWORDS: readonly string[] = [
  K.requirementsBlock,
  K.requiresLine,
  K.sockets,
  K.itemLevel,
  K.note,
  'Experience:',
];
/** `Label: value` (labels are words, spaces, apostrophes, parentheses). */
const PROPERTY = /^([A-Za-z][\w '()]*):\s*(.*)$/;
const AUGMENTED = ' (augmented)';

const MOD_GROUP: Record<ModifierSource, ModGroup> = {
  enchant: 'enchant',
  implicit: 'implicit',
  scourge: 'implicit',
  explicit: 'explicit',
  crafted: 'explicit',
  fractured: 'explicit',
  crucible: 'explicit',
  rune: 'explicit',
  desecrated: 'explicit',
};
const GROUP_ORDER: readonly ModGroup[] = ['enchant', 'implicit', 'explicit'];

function toProperty(line: string): ViewProperty {
  const augmented = line.endsWith(AUGMENTED);
  const text = augmented ? line.slice(0, -AUGMENTED.length) : line;
  const m = PROPERTY.exec(text);
  return m
    ? { label: m[1] ?? null, value: m[2] ?? '', augmented }
    : { label: null, value: text, augmented };
}

/** A property section: most lines are `Label: value` and none has its own block or is a mod header. */
function isPropertySection(section: string[], modTexts: ReadonlySet<string>): boolean {
  if (section.some((l) => l.startsWith('{') || OWN_BLOCK_KEYWORDS.some((k) => l.startsWith(k))))
    return false;
  // A mod with a colon (`Trigger: ...`) must not turn its section into properties.
  if (section.some((l) => modTexts.has(stripTag(l)))) return false;
  return section.filter((l) => PROPERTY.test(l)).length * 2 >= section.length;
}

/** Mod line without its trailing source tag, as in `ItemModifier.text` (non-advanced lines have no roll ranges). */
function stripTag(line: string): string {
  const tag = MOD_SOURCE_TAGS.find(([t]) => line.endsWith(t));
  return tag ? line.slice(0, -tag[0].length).trim() : line;
}

/** Free text without own-block keywords, flags or usage hints (`Right click ...`). */
const isDescriptionSection = (section: string[]): boolean =>
  section.every(
    (l) =>
      !l.startsWith('{') &&
      !FLAG_LINES.has(l) &&
      !OWN_BLOCK_KEYWORDS.some((k) => l.startsWith(k)) &&
      !DESCRIPTION_PREFIXES.some((p) => l.startsWith(p)),
  );

function requirementsText(item: ParsedItem): string | null {
  const { level, str, dex, int } = item.requirements;
  const parts = [
    level !== undefined ? `Level ${level}` : null,
    str !== undefined ? `${str} Str` : null,
    dex !== undefined ? `${dex} Dex` : null,
    int !== undefined ? `${int} Int` : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? `Requires ${parts.join(', ')}` : null;
}

/** Flag lines the item shows (Corrupted, Mirrored, influences, ...), in clipboard order. */
function flagLines(item: ParsedItem): string[] {
  const flags = item.sections.slice(1).flatMap((s) => (s.every((l) => FLAG_LINES.has(l)) ? s : []));
  return [...new Set(flags)];
}

/**
 * Game-neutral: works on the ParsedItem (which already carries `item.game`); the keyword strings are the
 * same ones parseItem used, so PoE2 support comes with the PoE2 parser.
 *
 * Display blocks for a parsed item: properties, requirements, sockets, item level, mods, flags, note. */
export function itemView(item: ParsedItem): ItemView {
  const blocks: ViewBlock[] = [];
  // sections[0] is the header (class, rarity, name, base).
  const modTexts = new Set(item.modifiers.map((m) => m.text));
  const describes = item.rarity !== null && NO_MODIFIER_RARITIES.has(item.rarity);
  // Descriptions follow requirements in game (gems), so they are collected and added later.
  const descriptions: ViewBlock[] = [];
  for (const section of item.sections.slice(1)) {
    if (isPropertySection(section, modTexts))
      blocks.push({ kind: 'properties', lines: section.map(toProperty) });
    else if (describes && isDescriptionSection(section))
      descriptions.push({ kind: 'description', lines: section });
  }
  const requirements = requirementsText(item);
  if (requirements) blocks.push({ kind: 'requirements', text: requirements });
  if (item.sockets) blocks.push({ kind: 'sockets', groups: item.sockets });
  if (item.itemLevel !== null) blocks.push({ kind: 'itemLevel', value: item.itemLevel });
  for (const group of GROUP_ORDER) {
    const mods = item.modifiers.filter((m) => MOD_GROUP[m.source] === group);
    if (mods.length > 0) blocks.push({ kind: 'mods', group, mods });
  }
  blocks.push(...descriptions);
  const flags = flagLines(item);
  if (flags.length > 0) blocks.push({ kind: 'flags', flags });
  if (item.note) blocks.push({ kind: 'note', text: item.note });
  return {
    rarity: item.rarity,
    name: item.name,
    baseType: item.baseType,
    itemClass: item.itemClass,
    blocks,
  };
}
