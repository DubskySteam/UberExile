// Game input: ONE chat command or copy per call, and only from a user keypress or click.
// Build commands with `@uberexile/domain/chat` (invite, kick, tradeWith, hideout, whisper).
import type { ChatCommand } from '@uberexile/domain/chat';
import { type AppError, commands } from '@/core/ipc';
import { useSettings } from '@/core/settings';

export type GameInputErrorKind = 'InvalidInput' | 'Busy' | 'GameUnavailable' | 'GameElevated';

/** Sends one chat line to the game. Rejects with an `AppError` (see `isGameInputError`). */
export async function sendChat(cmd: ChatCommand): Promise<void> {
  await commands.gameSendChat(cmd);
}

/**
 * Copies the hovered item's text: ONE Ctrl+C (`advanced`: Ctrl+Alt+C). Call only from
 * a hotkey while the game is focused; it never focuses the game itself. Resolves `null` when
 * nothing is hovered. Restores the old clipboard per the `restoreClipboard` setting.
 */
export async function copyHoveredItem(advanced = false): Promise<string | null> {
  const { restoreClipboard } = useSettings.getState().settings;
  return commands.gameCopyItem(advanced, restoreClipboard);
}

/** True if `e` is an AppError of the given kind, e.g. `isGameInputError(e, 'Busy')`. */
export function isGameInputError(e: unknown, kind: GameInputErrorKind): e is AppError {
  return typeof e === 'object' && e !== null && 'kind' in e && (e as AppError).kind === kind;
}
