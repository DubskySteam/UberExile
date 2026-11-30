import type { ParsedItem } from '../item';
import type { ChromaticInput } from './chromatic';

// "Paste item": requirements + socket count from a parsed clipboard item. Pure.

export type ItemSocketInfo = Pick<ChromaticInput, 'requirements' | 'socketCount'>;

/** null when the item has no sockets (nothing to colour). */
export function socketInfoFromItem(item: ParsedItem): ItemSocketInfo | null {
  const socketCount = (item.sockets ?? []).reduce((n, group) => n + group.length, 0);
  if (socketCount === 0) return null;
  const { str = 0, dex = 0, int = 0 } = item.requirements;
  return { requirements: { str, dex, int }, socketCount: Math.min(socketCount, 6) };
}
