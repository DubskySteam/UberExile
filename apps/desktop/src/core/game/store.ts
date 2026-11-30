// Game window state: fed by the Rust `GameWindow` event plus one initial snapshot.
// Rust only emits on change, so subscribers can react to every update.
import { create } from 'zustand';
import { commands, errorMessage, events, type GameWindow } from '@/core/ipc';

export const NOT_RUNNING: GameWindow = {
  state: 'notRunning',
  game: null,
  clientRect: null,
  exePath: null,
};

export const useGameWindow = create<GameWindow>(() => NOT_RUNNING);

/** True once an event has arrived, so a late initial snapshot never overwrites it. */
let gotEvent = false;

export function applyGameWindow(next: GameWindow): void {
  gotEvent = true;
  useGameWindow.setState(next, true);
}

/** Call once per window that needs it. Returns an unlisten function. */
export async function startGameWindowTracking(): Promise<() => void> {
  const unlisten = await events.gameWindow.listen(({ payload }) => applyGameWindow(payload));
  try {
    const snapshot = await commands.gameWindowState();
    if (!gotEvent) useGameWindow.setState(snapshot, true);
  } catch (e) {
    console.error(`game window: ${errorMessage(e)}`);
  }
  return unlisten;
}
