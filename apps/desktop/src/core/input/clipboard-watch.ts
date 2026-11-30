// Clipboard watch: polls the cheap clipboard sequence number and reads the text only
// when it changed. It only reads; it never sends input.

import { commands } from '@/core/ipc';
import { readClipboard } from './clipboard';

export interface ClipboardWatchDeps {
  sequence(): Promise<number>;
  read(): Promise<string | null>;
  /** Poll only while this is true (e.g. game focused). */
  active(): boolean;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
}

const DEFAULT_DEPS: ClipboardWatchDeps = {
  sequence: () => commands.clipboardSequence(),
  read: readClipboard,
  active: () => true,
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (id) => clearInterval(id as ReturnType<typeof setInterval>),
};

export const CLIPBOARD_POLL_MS = 250;

/**
 * Calls `onText` for every clipboard change seen while `active()`. The first poll only records
 * the current sequence, so text that was already in the clipboard is not reported. Returns a stop function.
 */
export function watchClipboard(
  onText: (text: string) => void,
  deps: Partial<ClipboardWatchDeps> = {},
): () => void {
  const d = { ...DEFAULT_DEPS, ...deps };
  let last: number | null = null;
  let busy = false;
  const tick = async () => {
    if (busy) return;
    if (!d.active()) {
      // Re-baseline on return: copies made in other apps meanwhile are not reported.
      last = null;
      return;
    }
    busy = true;
    try {
      const seq = await d.sequence();
      if (last === null || seq === last) {
        last = seq;
        return;
      }
      last = seq;
      const text = await d.read();
      if (text) onText(text);
    } catch (e) {
      console.error('clipboard watch: poll failed', e);
    } finally {
      busy = false;
    }
  };
  const id = d.setInterval(() => void tick(), CLIPBOARD_POLL_MS);
  return () => d.clearInterval(id);
}
