// Main window aspect-ratio lock: pushes the `lockAspectRatio` setting to Rust, which
// subclasses the window (corner-only resize at 16:9). Main window only.
import { commands } from '@/core/ipc';
import { useSettings } from '@/core/settings';

type SetLock = (enabled: boolean) => Promise<unknown>;

const send = (setLock: SetLock, enabled: boolean) =>
  setLock(enabled).catch((e: unknown) => console.error('window lock: update failed', e));

/** Call once at startup, after loadSettings(). Returns a disposer. */
export function startWindowLockSync(
  setLock: SetLock = (enabled) => commands.windowSetAspectLock(enabled),
): () => void {
  void send(setLock, useSettings.getState().settings.lockAspectRatio);
  return useSettings.subscribe((s, prev) => {
    if (s.settings.lockAspectRatio !== prev.settings.lockAspectRatio) {
      void send(setLock, s.settings.lockAspectRatio);
    }
  });
}
