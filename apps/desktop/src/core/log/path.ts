// Client.txt path. `settings.clientLogPath` is an override; null = auto-detect.
// Detects at startup, when the game changes and whenever the game starts (exe path appears),
// then (re)starts the log tail only when the effective path actually changes.
import { create } from 'zustand';
import { useGameWindow } from '@/core/game';
import { commands, errorMessage } from '@/core/ipc';
import { useSettings } from '@/core/settings';

interface LogPathState {
  /** Last auto-detected path (null = nothing found). */
  detected: string | null;
  /** Path the tail is running on (null = stopped). */
  active: string | null;
  /** Last logTailStart/Stop failure (null after a success). */
  startError: string | null;
}

export const useLogPath = create<LogPathState>(() => ({
  detected: null,
  active: null,
  startError: null,
}));

export function effectiveLogPath(override: string | null, detected: string | null): string | null {
  return override ?? detected;
}

async function applyTail(): Promise<void> {
  const target = effectiveLogPath(
    useSettings.getState().settings.clientLogPath,
    useLogPath.getState().detected,
  );
  if (target === useLogPath.getState().active) return;
  useLogPath.setState({ active: target });
  try {
    if (target) await commands.logTailStart(target);
    else await commands.logTailStop();
    // A newer applyTail may have started meanwhile; only the latest target records its outcome.
    if (useLogPath.getState().active === target) useLogPath.setState({ startError: null });
  } catch (e) {
    const message = errorMessage(e);
    console.error(`log tail: ${message}`);
    if (useLogPath.getState().active === target) {
      useLogPath.setState({ active: null, startError: message });
    }
  }
}

let detectSeq = 0;

async function redetect(): Promise<void> {
  const seq = ++detectSeq;
  const { exePath } = useGameWindow.getState();
  const { game } = useSettings.getState().settings;
  let detected: string | null = null;
  try {
    detected = await commands.logDetectPath(exePath, game);
  } catch (e) {
    console.error(`log detect: ${errorMessage(e)}`);
  }
  if (seq !== detectSeq) return; // a newer detection superseded this one
  useLogPath.setState({ detected });
  await applyTail();
}

/** Main window only, after settings and game tracking are loaded. Returns an unsubscribe. */
export async function startLogPathSync(): Promise<() => void> {
  await redetect();
  const offSettings = useSettings.subscribe((s, prev) => {
    if (s.settings.game !== prev.settings.game) void redetect();
    else if (s.settings.clientLogPath !== prev.settings.clientLogPath) void applyTail();
  });
  const offGame = useGameWindow.subscribe((g, prev) => {
    if (g.exePath && g.exePath !== prev.exePath) void redetect();
  });
  return () => {
    offSettings();
    offGame();
  };
}
