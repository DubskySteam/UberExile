// Custom chat commands → hotkey actions. Each press sends exactly ONE validated command (ToS:
// one server action per keypress); invalid stored commands get no action at all.
import { type ChatCommand, customCommand, customCommandProblem } from '@uberexile/domain/chat';
import type { HotkeyActionDefinition } from '@/core/hotkeys';
import { ID } from './id';
import type { CustomCommand } from './settings';

export const COMMAND_ACTION_PREFIX = 'cmd.';

/** Global action id of a custom command (as used in app settings `hotkeys`). */
export const commandActionId = (id: string) => `${ID}.${COMMAND_ACTION_PREFIX}${id}`;

export function commandActions(
  commands: readonly CustomCommand[],
  send: (cmd: ChatCommand) => Promise<void>,
): HotkeyActionDefinition[] {
  return commands.flatMap((c) => {
    if (customCommandProblem(c.command) !== null) return [];
    const text = c.command.trim();
    return [
      {
        id: `${COMMAND_ACTION_PREFIX}${c.id}`,
        title: `Chat: ${c.label.trim() || text}${c.label.trim() ? ` (${text})` : ''}`,
        sendsGameInput: true,
        run: () => send(customCommand(text)),
      },
    ];
  });
}

/** Short random id for a new command (lowercase letters + digits). */
export function newCommandId(existing: readonly CustomCommand[], random = Math.random): string {
  for (;;) {
    const id = random().toString(36).slice(2, 10) || 'c';
    if (!existing.some((c) => c.id === id)) return id;
  }
}
