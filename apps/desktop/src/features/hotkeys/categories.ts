// Hotkeys page categories: one per action group (App + each feature with actions), then
// the custom chat commands and import/export. Ids of the last two can't clash with feature ids.
import { actionGroup } from '@/core/hotkeys';

export const COMMANDS_CATEGORY = '@commands';
export const TRANSFER_CATEGORY = '@transfer';

export type HotkeyCategory =
  | { kind: 'group'; id: string; label: string; count: number }
  | { kind: 'commands'; id: typeof COMMANDS_CATEGORY; label: string }
  | { kind: 'transfer'; id: typeof TRANSFER_CATEGORY; label: string };

/** Groups in catalog order (only those with actions), then Chat commands and Import / export. */
export function hotkeyCategories(
  groups: Readonly<Record<string, string>>,
  actions: readonly { id: string }[],
): HotkeyCategory[] {
  const counts = new Map<string, number>();
  for (const a of actions) {
    const g = actionGroup(a.id);
    counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  const groupCategories: HotkeyCategory[] = Object.entries(groups).flatMap(([id, label]) => {
    const count = counts.get(id) ?? 0;
    return count > 0 ? [{ kind: 'group' as const, id, label, count }] : [];
  });
  return [
    ...groupCategories,
    { kind: 'commands', id: COMMANDS_CATEGORY, label: 'Chat commands' },
    { kind: 'transfer', id: TRANSFER_CATEGORY, label: 'Import / export' },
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
