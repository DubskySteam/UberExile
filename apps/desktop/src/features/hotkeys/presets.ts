// Chat commands a new install starts with, each on its own key. Updating players keep the commands
// they have. Each is one command per press, like every custom command (ToS).
import { normalizeAccelerator } from '@/core/hotkeys';
import { commandActionId } from './commands';
import type { CustomCommand } from './settings';

export const PRESET_COMMANDS: readonly { command: CustomCommand; key: string }[] = [
  { command: { id: 'hideout', label: 'Hideout', command: '/hideout' }, key: 'F6' },
  { command: { id: 'exit', label: 'Exit to character select', command: '/exit' }, key: 'F7' },
];

/**
 * The commands and bindings with every preset not there yet added; null when nothing is missing.
 * A preset's key is left unbound when the player already uses it for something else. No built-in
 * or feature action defaults to F6 or F7; a new default there must not collide with these.
 */
export function withPresets(
  commands: readonly CustomCommand[],
  bindings: Readonly<Record<string, string | null>>,
): { commands: CustomCommand[]; bindings: Record<string, string | null> } | null {
  const missing = PRESET_COMMANDS.filter((p) => !commands.some((c) => c.id === p.command.id));
  if (missing.length === 0) return null;
  const used = new Set(
    Object.values(bindings).flatMap((k) => (k ? [normalizeAccelerator(k) ?? k] : [])),
  );
  const added: Record<string, string | null> = {};
  for (const p of missing) {
    const key = normalizeAccelerator(p.key) ?? p.key;
    if (used.has(key) || Object.hasOwn(bindings, commandActionId(p.command.id))) continue;
    added[commandActionId(p.command.id)] = p.key;
    used.add(key);
  }
  return {
    commands: [...commands, ...missing.map((p) => p.command)],
    bindings: { ...bindings, ...added },
  };
}

/**
 * The bindings "Reset to defaults" leaves: every action on its own default, plus the preset chat
 * commands the player still has on their keys, as on a new install.
 */
export function defaultBindings(commands: readonly CustomCommand[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const p of PRESET_COMMANDS) {
    if (commands.some((c) => c.id === p.command.id)) out[commandActionId(p.command.id)] = p.key;
  }
  return out;
}
