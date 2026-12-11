// Mods ticked in the overlay popup: pure helpers, overlay-safe (types only from the market module).
import type { ParsedItem } from '@uberexile/domain/item';
import type { TradeFilterRow } from '@uberexile/domain/market';

const SOURCE_TAG: Record<string, string> = {
  pseudo: 'total',
  implicit: 'implicit',
  crafted: 'crafted',
  fractured: 'fractured',
  enchant: 'enchant',
  scourge: 'scourge',
  desecrated: 'desecrated',
  rune: 'augment',
};

/** A mod's tag: its source when not explicit, else its tier (advanced copy only). */
export const modTag = (source: string, tier: number | undefined): string | null =>
  SOURCE_TAG[source] ?? (tier === undefined ? null : `T${tier}`);

/** The tier of the item mod a row searches for (advanced copy only); undefined when unknown. */
export const tierFor = (
  item: Pick<ParsedItem, 'modifiers'> | undefined,
  row: Pick<TradeFilterRow, 'text' | 'source'>,
): number | undefined =>
  item?.modifiers.find((m) => m.text === row.text && m.source === row.source)?.tier;

/** Identifies the rows a draft was made for: a new check or a finished search drops the draft. */
export const rowsKey = (seq: number, rows: readonly TradeFilterRow[]): string =>
  `${seq}|${rows.map((r) => `${r.statId}:${r.enabled ? 1 : 0}:${r.min ?? ''}`).join(',')}`;

/** True when the ticks differ from the rows the shown price was searched with. */
export const modsChanged = (
  rows: readonly TradeFilterRow[],
  enabled: readonly boolean[],
): boolean => enabled.length === rows.length && rows.some((r, i) => r.enabled !== enabled[i]);

/** The rows with the popup's ticks; null when they don't belong to these rows. */
export function withEnabled(
  rows: readonly TradeFilterRow[],
  enabled: readonly boolean[],
): TradeFilterRow[] | null {
  if (enabled.length !== rows.length) return null;
  return rows.map((r, i) => (r.enabled === enabled[i] ? r : { ...r, enabled: !!enabled[i] }));
}

// Short trade wording for the minimal popup: the stat text ("+# to maximum Life") with the long
// words cut, in order. The full line stays on hover.
const SHORTER: [RegExp, string][] = [
  [/\s*\((?:Local|Global)\)$/i, ''],
  [/^Adds # to # /, '# to # '],
  [/^([+-]?#%?) to (?!#)/, '$1 '],
  [/\btotal to\b/, 'total'],
  [/\bmaximum\b/g, 'max'],
  [/\bElemental\b/g, 'Ele'],
  [/\bResistances?\b/g, 'Res'],
  [/\bPhysical Damage\b/g, 'Phys'],
  [/\bincreased\b/g, 'inc'],
  [/\breduced\b/g, 'red'],
  [/\bCritical Strike\b/g, 'Crit'],
  [/\bEnergy Shield\b/g, 'ES'],
  [/\b(Evasion|Accuracy) Rating\b/g, '$1'],
  [/\b(Rarity|Quantity) of Items found\b/g, '$1'],
  [/\bAttributes\b/g, 'Attr'],
  [/\bStrength\b/g, 'Str'],
  [/\bDexterity\b/g, 'Dex'],
  [/\bIntelligence\b/g, 'Int'],
  [/\bMovement Speed\b/g, 'Move Speed'],
  [/ Regenerated per second\b/g, ' Regen/s'],
  [/ and /g, ' & '],
];

/** "+# max Life" for "+# to maximum Life"; the item's own text when the row has no stat text. */
export function shortStat(row: Pick<TradeFilterRow, 'statText' | 'text'>): string {
  if (!row.statText) return row.text;
  return SHORTER.reduce((s, [from, to]) => s.replace(from, to), row.statText);
}

/** Source order in the minimal popup: totals first, then what you'd untick first, the implicit last. */
const SOURCE_ORDER = ['pseudo', 'explicit', 'fractured', 'crafted', 'implicit', 'enchant'];

/** Row indices in display order (stable within a source); the draft keeps the original order. */
export function displayOrder(rows: readonly Pick<TradeFilterRow, 'source'>[]): number[] {
  const rank = (source: string) => {
    const i = SOURCE_ORDER.indexOf(source);
    return i === -1 ? SOURCE_ORDER.length : i;
  };
  return rows
    .map((_, i) => i)
    .sort((a, b) => rank(rows[a]?.source ?? '') - rank(rows[b]?.source ?? '') || a - b);
}
