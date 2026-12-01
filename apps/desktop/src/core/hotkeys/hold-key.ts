// Direct key registration outside the binding list: popups that own Esc, and dev checks.
import { register, unregister } from '@tauri-apps/plugin-global-shortcut';
import { errorMessage } from '@/core/ipc';

/**
 * Temporarily owns one key (e.g. `Escape` while a popup is open) and calls `onPress` on press.
 * Release it as soon as it isn't needed: while held, the key does not reach the game.
 * Never sends game input. Resolves to a release function (no-op if registering failed).
 */
export async function holdKey(accelerator: string, onPress: () => void): Promise<() => void> {
  try {
    await register(accelerator, (e) => {
      if (e.state === 'Pressed') onPress();
    });
  } catch (e) {
    console.error(`hotkeys: could not hold ${accelerator}: ${errorMessage(e)}`);
    return () => {};
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    void unregister(accelerator).catch(() => {});
  };
}

/** Dev-only (manual checks): registers one shortcut regardless of focus. */
export async function registerDevHotkey(
  accelerator: string,
  onPress: () => void,
): Promise<() => void> {
  await register(accelerator, (e) => {
    if (e.state === 'Pressed') onPress();
  });
  return () => void unregister(accelerator).catch(() => {});
}
