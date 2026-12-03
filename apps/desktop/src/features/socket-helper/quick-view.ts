// Quick-view: hovered item + wanted colours from the last page input → best method. Pure; the
// store contract the overlay needs lives in state.ts.
import { parseItem } from '@uberexile/domain/item';
import {
  type ChromaticInput,
  compareMethods,
  type SocketColors,
  socketInfoFromItem,
} from '@uberexile/domain/sockets';
import { errorMessage } from '@/core/ipc';
import type { QuickContent } from './state';

export interface QuickViewDeps {
  /** ONE copy of the hovered item. */
  copy(): Promise<string | null>;
  /** Wanted colours from the last Socket Helper page input. */
  desired(): SocketColors;
}

const unavailable = (title: string, message: string): QuickContent => ({
  status: 'unavailable',
  title,
  desired: null,
  socketCount: null,
  best: null,
  runnerUp: null,
  message,
});

export async function runQuickView(deps: QuickViewDeps): Promise<QuickContent> {
  let text: string | null;
  try {
    text = await deps.copy();
  } catch (e) {
    return unavailable('Socket colours', errorMessage(e));
  }
  // Socket colours exist only in PoE1 (the feature is `games: ['poe1']`).
  const item = text ? parseItem(text, 'poe1') : null;
  if (!item)
    return unavailable('Socket colours', 'Nothing copied. Hover an item and press the hotkey.');
  const title = item.name ?? item.baseType;
  const info = socketInfoFromItem(item);
  if (!info) return unavailable(title, 'This item has no sockets.');
  const desired = deps.desired();
  const wanted = desired.red + desired.green + desired.blue;
  if (wanted === 0)
    return unavailable(title, 'Set the wanted colours on the Socket Helper page first.');
  if (wanted > info.socketCount) {
    return unavailable(
      title,
      `You want ${wanted} colours but this item has ${info.socketCount} sockets.`,
    );
  }
  const input: ChromaticInput = { ...info, desired };
  const [best, runnerUp] = compareMethods(input);
  return {
    status: 'ready',
    title,
    desired,
    socketCount: info.socketCount,
    best: best ?? null,
    runnerUp: runnerUp ?? null,
  };
}
