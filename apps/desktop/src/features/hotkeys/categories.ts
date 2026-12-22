// Hotkeys page categories: one per action group (App + each tool with actions), then the chat
// commands (this feature's own actions) and import/export. Ids of the last two can't clash with
// feature ids.
import { actionGroup } from '@/core/hotkeys';
import { ID } from './id';

export const COMMANDS_CATEGORY = '@commands';
export const TRANSFER_CATEGORY = '@transfer';

export type HotkeyCategory =
  | { kind: 'group'; id: string; label: string; actionIds: string[] }
  | { kind: 'commands'; id: typeof COMMANDS_CATEGORY; label: string; actionIds: string[] }
  | { kind: 'transfer'; id: typeof TRANSFER_CATEGORY; label: string; actionIds: string[] };

/**
 * Groups in catalog order (only those with actions), then Chat commands and Import / export. The
 * chat commands are this feature's actions; Import / export covers every action.
 */
export function hotkeyCategories(
  groups: Readonly<Record<string, string>>,
  actions: readonly { id: string }[],
): HotkeyCategory[] {
  const byGroup = new Map<string, string[]>();
  for (const a of actions) {
    const g = actionGroup(a.id);
    byGroup.set(g, [...(byGroup.get(g) ?? []), a.id]);
  }
  const groupCategories: HotkeyCategory[] = Object.entries(groups).flatMap(([id, label]) => {
    const actionIds = byGroup.get(id) ?? [];
    return id !== ID && actionIds.length > 0
      ? [{ kind: 'group' as const, id, label, actionIds }]
      : [];
  });
  return [
    ...groupCategories,
    {
      kind: 'commands',
      id: COMMANDS_CATEGORY,
      label: 'Chat commands',
      actionIds: byGroup.get(ID) ?? [],
    },
    {
      kind: 'transfer',
      id: TRANSFER_CATEGORY,
      label: 'Import / export',
      actionIds: actions.map((a) => a.id),
    },
  ];
}

/** The requested category if it exists, else the first one. */
export function activeHotkeyCategory(
  categories: readonly HotkeyCategory[],
  requested: string | null,
): HotkeyCategory {
  const first = categories[0];
  if (!first) throw new Error('hotkeyCategories always has the built-in categories');
  return categories.find((c) => c.id === requested) ?? first;
}
