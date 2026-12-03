// Mods ticked in the overlay popup: pure helpers, overlay-safe (types only from the market module).
import type { ParsedItem } from '@uberexile/domain/item';
import type { TradeFilterRow } from '@uberexile/domain/market';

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
