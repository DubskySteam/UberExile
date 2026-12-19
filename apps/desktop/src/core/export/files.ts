// Copy an export image to the clipboard, save it to Pictures\UberExile, show it in Explorer.
// Main window only. Commands reject with an AppError; callers show `errorMessage(e)`.
import { writeImage } from '@tauri-apps/plugin-clipboard-manager';
import { commands } from '@/core/ipc';

const bytes = async (png: Blob): Promise<Uint8Array> => new Uint8Array(await png.arrayBuffer());

/** Puts the PNG on the clipboard (as PNG and bitmap), ready to paste into Discord. */
export async function copyImage(png: Blob): Promise<void> {
  await writeImage(await bytes(png));
}

/** Saves the PNG as `<Pictures>\UberExile\<name>.png` (a new file each time); returns its path. */
export async function saveImage(name: string, png: Blob): Promise<string> {
  return commands.exportSaveImage(name, Array.from(await bytes(png)));
}

/** Shows a saved image selected in Explorer. */
export async function revealImage(path: string): Promise<void> {
  await commands.exportRevealImage(path);
}

/** `trade-history-2026-12-18-1650`: the export id plus the local date and time. */
export function exportFileName(exportId: string, now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const slug = exportId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `${slug || 'export'}-${stamp}`;
}
