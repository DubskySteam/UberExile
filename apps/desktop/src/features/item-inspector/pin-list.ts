// Pins as text, to keep or share: Export pins copies them, Import pins adds the ones it finds.
// The same entries as inspector-pins.json, wrapped so another text is never taken for a pin list.
import { loadPins, toStoredPin } from './pins';
import { addPins, type InspectedItem, MAX_PINS, pinCount, useInspected } from './recent-items';

const KIND = 'uberexile-pins';

/** The pinned items as one JSON text. */
export function pinsToText(items: readonly InspectedItem[]): string {
  const pins = items.filter((i) => i.pinned).map(toStoredPin);
  return JSON.stringify({ kind: KIND, version: 1, pins }, null, 2);
}

/** The pins in a text from `pinsToText`; null when the text is not a pin list. */
export function pinsFromText(text: string): InspectedItem[] | null {
  let data: unknown;
  try {
    // A text editor may add a byte order mark or blank lines around it.
    data = JSON.parse(text.replace(/^\uFEFF/, '').trim());
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { kind, pins } = data as { kind?: unknown; pins?: unknown };
  if (kind !== KIND || !Array.isArray(pins)) return null;
  return loadPins(pins).pins.map((p) => ({ ...p, pinned: true }));
}

/**
 * Adds the pins that are new (by id) up to MAX_PINS, behind the current entries. Returns how
 * many were added and how many were left out (already there, or no room).
 */
export function importPins(pins: readonly InspectedItem[]): { added: number; skipped: number } {
  const { items } = useInspected.getState();
  const ids = new Set(items.map((i) => i.id));
  const room = Math.max(0, MAX_PINS - pinCount(items));
  const fresh = pins.filter((p) => !ids.has(p.id)).slice(0, room);
  addPins(fresh);
  return { added: fresh.length, skipped: pins.length - fresh.length };
}
