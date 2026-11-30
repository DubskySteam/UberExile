// Start / kill the game. Main window only (pulls in settings + log path).
// Each call is one OS action from one user click; nothing here retries or loops.
import type { GameId } from '@uberexile/domain';
import { commands } from '@/core/ipc';
import { useLogPath } from '@/core/log';
import { useSettings } from '@/core/settings';
import { useGameWindow } from './store';

/** How long the button shows "Starting…" before allowing another click (Steam can be slow). */
export const LAUNCH_PENDING_MS = 60_000;

/** How long "Kill" stays armed after the first click. */
export const KILL_CONFIRM_MS = 4_000;

export type GameButtonMode = 'start' | 'starting' | 'kill' | 'confirm-kill' | 'killing';

/** Start/Kill button state. `starting`/`killing` = a call or a launch is in flight. */
export function gameButtonMode(s: {
  running: boolean;
  starting: boolean;
  killing: boolean;
  armed: boolean;
}): GameButtonMode {
  if (s.running) return s.killing ? 'killing' : s.armed ? 'confirm-kill' : 'kill';
  return s.starting ? 'starting' : 'start';
}

/** Starts `game` using the remembered exe, else the install folder of the Client.txt in use. */
export function launchGame(game: GameId): Promise<string> {
  const hint = useSettings.getState().settings.gameExePaths[game];
  return commands.gameLaunch(game, hint, useLogPath.getState().active);
}

/** Terminates the running game process. Confirm with the user first. */
export function killGame(): Promise<null> {
  return commands.gameKill();
}

/** Remembers the exe of each game the tracker sees, so Start works without a Client.txt hint. */
export function startGameExeMemory(): () => void {
  const remember = () => {
    const { game, exePath } = useGameWindow.getState();
    if (!game || !exePath) return;
    const { settings, update } = useSettings.getState();
    if (settings.gameExePaths[game] === exePath) return;
    update({ gameExePaths: { ...settings.gameExePaths, [game]: exePath } }).catch((e: unknown) =>
      console.error('game launch: saving exe path failed', e),
    );
  };
  remember();
  return useGameWindow.subscribe((s, prev) => {
    if (s.exePath !== prev.exePath || s.game !== prev.game) remember();
  });
}
