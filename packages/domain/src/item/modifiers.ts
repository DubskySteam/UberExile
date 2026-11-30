import {
  DESCRIPTION_PREFIXES,
  FLAG_LINES,
  ITEM_KEYWORDS as K,
  MOD_SOURCE_TAGS,
  NO_MODIFIER_RARITIES,
} from './keywords';
import type { ItemModifier, ItemRarity, ModifierSource, ParsedItem } from './types';

// Modifiers (with source tags and Ctrl+Alt+C headers), flags and the price note.
// Section roles are guessed without a stat database.

export interface ItemExtras {
  modifiers: ItemModifier[];
  flags: ParsedItem['flags'];
  note: string | null;
}

/** `Label: value` / `Requirements:`. Advanced `{ ... }` headers are excluded by the caller. */
const PROPERTY_LINE = /^[A-Za-z][\w '()]*:(\s|$)/;
/** `{ Prefix Modifier "Hale" (Tier: 7) — Life }` */
const ADVANCED_HEADER = /^\{(.*)\}$/;
/** Roll range right after a value: `+95(90-99)` → `+95`, `-3(-4--2)` → `-3`. */
const ROLL_RANGE = /(\d)\([+-]?[\d.]+-[+-]?[\d.]+\)/g;
/** Reminder text in the advanced view, e.g. `(Chill: ...)`. */
const REMINDER_LINE = /^\(.*\)$/;

interface Pending {
  source?: ModifierSource;
  tier?: number;
  name?: string;
}

function readAdvancedHeader(inner: string): Pending {
  const pending: Pending = {};
  const name = /"([^"]+)"/.exec(inner);
  if (name?.[1]) pending.name = name[1];
  const tier = /\(Tier:\s*(\d+)\)/.exec(inner);
  if (tier?.[1]) pending.tier = Number(tier[1]);
  // Ignore the quoted mod name so e.g. "Crafted ..." as a name doesn't set the source.
  const kind = inner.replace(/"[^"]*"/g, '');
  for (const [word, source] of ADVANCED_SOURCE_WORDS) {
    if (new RegExp(`\\b${word}\\b`).test(kind)) {
      pending.source = source;
      break;
    }
  }
  return pending;
}

/** Header words that imply a source (unverified beyond Implicit/Crafted). Line tags still win. */
const ADVANCED_SOURCE_WORDS: [word: string, source: ModifierSource][] = [
  ['Implicit', 'implicit'],
  ['Crafted', 'crafted'],
  ['Enchant', 'enchant'],
  ['Fractured', 'fractured'],
];

function readModLine(line: string, pending: Pending): ItemModifier {
  let text = line;
  let source: ModifierSource = pending.source ?? 'explicit';
  for (const [tag, tagSource] of MOD_SOURCE_TAGS) {
    if (text.endsWith(tag)) {
      text = text.slice(0, -tag.length).trim();
      source = tagSource;
      break;
    }
  }
  const mod: ItemModifier = { source, text: text.replace(ROLL_RANGE, '$1') };
  if (pending.tier !== undefined) mod.tier = pending.tier;
  if (pending.name !== undefined) mod.name = pending.name;
  return mod;
}

function readModSection(section: string[]): ItemModifier[] {
  const mods: ItemModifier[] = [];
  const advanced = isAdvanced(section);
  let pending: Pending = {};
  for (const line of section) {
    const header = ADVANCED_HEADER.exec(line);
    if (header) pending = readAdvancedHeader(header[1] ?? '');
    else if (!(advanced && REMINDER_LINE.test(line))) mods.push(readModLine(line, pending));
  }
  return mods;
}

const isAdvanced = (section: string[]) => section.some((l) => l.startsWith('{'));
const hasSourceTag = (line: string) => MOD_SOURCE_TAGS.some(([tag]) => line.endsWith(tag));

/** Flavour text guess: no digits and no source tags (mods nearly always have one or the other). */
const looksLikeFlavour = (section: string[]) =>
  !isAdvanced(section) && section.every((l) => !/\d/.test(l) && !hasSourceTag(l));

type Role = 'mods' | 'flags' | 'note' | 'skip';

function sectionRole(section: string[]): Role {
  if (isAdvanced(section)) return 'mods';
  if (section.length === 1 && section[0]?.startsWith(K.note)) return 'note';
  if (section.every((l) => FLAG_LINES.has(l))) return 'flags';
  // Property sections (`Armour: 1022`, gem stats). Majority rule so one odd colon in a mod section doesn't drop it.
  if (section.filter((l) => PROPERTY_LINE.test(l)).length * 2 >= section.length) return 'skip';
  if (section.some((l) => DESCRIPTION_PREFIXES.some((p) => l.startsWith(p)))) return 'skip';
  return 'mods';
}

/** Reads all sections after the header. */
export function readExtras(sections: string[][], rarity: ItemRarity | null): ItemExtras {
  const flags = { corrupted: false, mirrored: false, unidentified: false };
  let note: string | null = null;
  const modSections: string[][] = [];
  for (const section of sections) {
    const role = sectionRole(section);
    if (role === 'note') note = section[0]?.slice(K.note.length).trim() ?? null;
    else if (role === 'flags') {
      flags.corrupted ||= section.includes(K.corrupted);
      flags.mirrored ||= section.includes(K.mirrored);
      flags.unidentified ||= section.includes(K.unidentified);
    } else if (role === 'mods') modSections.push(section);
  }
  // Uniques usually end with flavour text; drop that last section only when it looks like flavour.
  const last = modSections.at(-1);
  if (rarity === 'Unique' && last && looksLikeFlavour(last)) modSections.pop();
  if (rarity !== null && NO_MODIFIER_RARITIES.has(rarity)) return { modifiers: [], flags, note };
  const all = modSections.flatMap(readModSection);
  // Normal items can't have explicit mods; keep only tagged lines (implicit, enchant, ...).
  const modifiers = rarity === 'Normal' ? all.filter((m) => m.source !== 'explicit') : all;
  return { modifiers, flags, note };
}
