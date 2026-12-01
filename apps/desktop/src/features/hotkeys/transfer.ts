// Export / import key bindings + custom commands as JSON (pure). Import replaces both and
// reports what will clash, so the user sees problems before applying.
import { customCommandProblem } from '@uberexile/domain/chat';
import { z } from 'zod';
import { type HotkeyAction, type HotkeyConflict, resolveHotkeys } from '@/core/hotkeys';
import { COMMAND_ACTION_PREFIX, commandActionId, commandActions } from './commands';
import { type CustomCommand, commandSchema, MAX_CUSTOM_COMMANDS } from './settings';

export const EXPORT_FORMAT = 'uberexile-hotkeys';
export const EXPORT_VERSION = 1;

const fileSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.literal(EXPORT_VERSION),
  bindings: z.record(z.string(), z.string().min(1).nullable()),
  commands: z.array(commandSchema).max(MAX_CUSTOM_COMMANDS),
});

export interface HotkeysData {
  bindings: Record<string, string | null>;
  commands: CustomCommand[];
}

export function exportHotkeys(data: HotkeysData): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      bindings: data.bindings,
      commands: data.commands,
    },
    null,
    2,
  );
}

export interface ImportReport {
  conflicts: HotkeyConflict[];
  /** Binding ids with no matching action (kept: a feature may add the action later). */
  unknownActions: string[];
  /** Imported commands that fail validation (kept, but get no hotkey until fixed). */
  invalidCommands: string[];
  /** Bindings whose key combination can't be parsed. */
  invalidBindings: { actionId: string; accelerator: string }[];
}

export type ImportResult =
  /** `canApply` false = conflicts or invalid bindings (same rule as the binding editor). */
  | { ok: true; data: HotkeysData; report: ImportReport; canApply: boolean }
  | { ok: false; error: string };

/**
 * Parses an export. `actions` = the current catalog; current custom-command actions are swapped
 * for the imported ones when checking conflicts.
 */
export function importHotkeys(text: string, actions: readonly HotkeyAction[]): ImportResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This is not JSON. Paste the text from "Copy export".' };
  }
  const parsed = fileSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` at ${issue.path.join('.')}` : '';
    return {
      ok: false,
      error: `Not a valid UberExile hotkeys export${where}: ${issue?.message ?? 'invalid'}.`,
    };
  }
  const { bindings, commands } = parsed.data;
  if (new Set(commands.map((c) => c.id)).size !== commands.length)
    return { ok: false, error: 'Not a valid UberExile hotkeys export: duplicate command ids.' };

  const imported = commandActions(commands, async () => {}).map((a) => ({
    ...a,
    id: `hotkeys.${a.id}`,
  }));
  const all = [
    ...actions.filter((a) => !a.id.startsWith(`hotkeys.${COMMAND_ACTION_PREFIX}`)),
    ...imported,
  ];
  const known = new Set([...all.map((a) => a.id), ...commands.map((c) => commandActionId(c.id))]);
  const resolution = resolveHotkeys(all, bindings);
  const report: ImportReport = {
    conflicts: resolution.conflicts,
    invalidBindings: resolution.invalid,
    unknownActions: Object.keys(bindings).filter((id) => !known.has(id)),
    invalidCommands: commands
      .filter((c) => customCommandProblem(c.command) !== null)
      .map((c) => c.label || c.command),
  };
  const canApply = report.conflicts.length === 0 && report.invalidBindings.length === 0;
  return { ok: true, data: { bindings, commands }, report, canApply };
}
