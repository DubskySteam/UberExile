// Getting the user's attention from the main window: taskbar flash, short generated sounds, bring to front.
// No game input, so it is safe to call from log events.
import { getCurrentWindow, UserAttentionType } from '@tauri-apps/api/window';

export {
  DEFAULT_SOUND,
  isSoundId,
  playSound,
  SOUND_IDS,
  SOUND_LABELS,
  type SoundId,
} from './sounds';

/** Flashes the main window's taskbar button until it is focused (no-op when already focused). */
export async function flashTaskbar(): Promise<void> {
  try {
    await getCurrentWindow().requestUserAttention(UserAttentionType.Informational);
  } catch (e) {
    console.error('attention: taskbar flash failed', e);
  }
}

/**
 * Shows, restores and focuses the main window (no game input). Windows may refuse to change the
 * foreground for a background app; then the taskbar button flashes instead.
 */
export async function bringToFront(): Promise<void> {
  try {
    const w = getCurrentWindow();
    await w.show();
    if (await w.isMinimized()) await w.unminimize();
    await w.setFocus();
    if (!(await w.isFocused())) await flashTaskbar();
  } catch (e) {
    console.error('attention: bring to front failed', e);
  }
}
