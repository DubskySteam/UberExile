// The quick start's "hotkeys at a glance": every action that has a key, grouped like the Hotkeys
// page, with the key the player will actually press (their own binding, else the default).
import { formatAccelerator, type HotkeyAction } from '@/core/hotkeys';

export interface HotkeyGroupSummary {
  title: string;
  keys: { title: string; key: string }[];
}

export function hotkeySummary(
  actions: readonly HotkeyAction[],
  groups: Readonly<Record<string, string>>,
  user: Readonly<Record<string, string | null>>,
): HotkeyGroupSummary[] {
  const out = new Map<string, HotkeyGroupSummary>();
  for (const action of actions) {
    const raw = Object.hasOwn(user, action.id) ? user[action.id] : action.defaultBinding;
    if (!raw?.trim()) continue;
    const groupId = action.id.slice(0, action.id.indexOf('.'));
    const title = groups[groupId] ?? groupId;
    const group = out.get(groupId) ?? { title, keys: [] };
    group.keys.push({ title: action.title, key: formatAccelerator(raw.trim()) });
    out.set(groupId, group);
  }
  return [...out.values()];
}
