import { ITEM_KEYWORDS as K, REQUIREMENT_ATTRIBUTES } from './keywords';
import type { ItemRarity, ItemRequirements, SocketColor, SocketGroup } from './types';

// Properties, requirements, sockets, item level, stack size and gem level.
// Scans all sections after the header; unknown lines are ignored.

export interface ItemProperties {
  itemLevel: number | null;
  quality: number | null;
  gemLevel: number | null;
  stackSize: number | null;
  requirements: ItemRequirements;
  sockets: SocketGroup[] | null;
}

const SOCKET_COLORS: ReadonlySet<string> = new Set<SocketColor>(['R', 'G', 'B', 'W', 'A', 'DV']);

/** Leading integer of a value such as `+20% (augmented)`, `1,234/5,000` or `70 (unmet)`. */
function leadingInt(value: string): number | null {
  const m = /^\+?(\d[\d,]*)/.exec(value);
  return m?.[1] ? Number(m[1].replace(/,/g, '')) : null;
}

function valueAfter(line: string, keyword: string): string | null {
  return line.startsWith(keyword) ? line.slice(keyword.length).trim() : null;
}

/** `R-R-B G` → [['R','R','B'],['G']]. Unknown colour tokens are dropped, so PoE2 rune sockets (`S S`) give null. */
export function parseSockets(value: string): SocketGroup[] | null {
  const groups = value
    .split(/\s+/)
    .map((g) => g.split('-').filter((c): c is SocketColor => SOCKET_COLORS.has(c)))
    .filter((g) => g.length > 0);
  return groups.length > 0 ? groups : null;
}

/** Block line inside `Requirements:` (`Level: 62`, `Str: 180`). */
function readBlockRequirement(line: string, req: ItemRequirements): void {
  const m = /^(\w+):\s*(.+)$/.exec(line);
  if (!m?.[1] || !m[2]) return;
  const value = leadingInt(m[2]);
  if (value === null) return;
  if (m[1] === 'Level') req.level = value;
  const attr = REQUIREMENT_ATTRIBUTES[m[1]];
  if (attr) req[attr] = value;
}

/** Compact line: `Requires Level 62, 180 Str, 40 Int` (optionally `Requires:`; PoE2 adds `(unmet)`). */
function readCompactRequirements(value: string, req: ItemRequirements): void {
  for (const part of value.replace(/^:/, '').split(',')) {
    const p = part.replace(/\s*\(unmet\)/g, '').trim();
    const level = /^Level\s+(\d+)/.exec(p);
    if (level?.[1]) {
      req.level = Number(level[1]);
      continue;
    }
    const attr = /^(\d+)\s+(\w+)/.exec(p);
    const key = attr?.[2] ? REQUIREMENT_ATTRIBUTES[attr[2]] : undefined;
    if (attr?.[1] && key) req[key] = Number(attr[1]);
  }
}

export function readProperties(sections: string[][], rarity: ItemRarity | null): ItemProperties {
  const props: ItemProperties = {
    itemLevel: null,
    quality: null,
    gemLevel: null,
    stackSize: null,
    requirements: {},
    sockets: null,
  };
  for (const section of sections) {
    const isReqBlock = section[0] === K.requirementsBlock;
    for (const line of isReqBlock ? section.slice(1) : section) {
      if (isReqBlock) {
        readBlockRequirement(line, props.requirements);
        continue;
      }
      readLine(line, rarity, props);
    }
  }
  return props;
}

type LineReader = (value: string, props: ItemProperties, rarity: ItemRarity | null) => void;

/** Keyword → reader. First match wins per line; repeated keywords keep the first value. */
const LINE_READERS: [keyword: string, read: LineReader][] = [
  [
    K.itemLevel,
    (v, p) => {
      p.itemLevel ??= leadingInt(v);
    },
  ],
  [
    K.quality,
    (v, p) => {
      p.quality ??= leadingInt(v);
    },
  ],
  [
    K.stackSize,
    (v, p) => {
      p.stackSize ??= leadingInt(v);
    },
  ],
  [
    K.sockets,
    (v, p) => {
      p.sockets ??= parseSockets(v);
    },
  ],
  [
    K.level,
    (v, p, rarity) => {
      if (rarity === 'Gem') p.gemLevel ??= leadingInt(v);
    },
  ],
  [
    K.requiresLine,
    (v, p) => {
      if (/^:?\s*(Level\b|\d+\s+(Str|Dex|Int)\b)/.test(v))
        readCompactRequirements(v, p.requirements);
    },
  ],
];

function readLine(line: string, rarity: ItemRarity | null, props: ItemProperties): void {
  for (const [keyword, read] of LINE_READERS) {
    const value = valueAfter(line, keyword);
    if (value !== null) {
      read(value, props, rarity);
      return;
    }
  }
}
