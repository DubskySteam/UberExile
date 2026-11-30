// Clipboard access for TS code. The native side uses the same plugin to save and restore the
// clipboard around the single chat paste or item copy.
import { readText, writeText } from '@tauri-apps/plugin-clipboard-manager';

export async function readClipboard(): Promise<string | null> {
  try {
    return await readText();
  } catch {
    return null; // empty clipboard or non-text content
  }
}

export function writeClipboard(text: string): Promise<void> {
  return writeText(text);
}
