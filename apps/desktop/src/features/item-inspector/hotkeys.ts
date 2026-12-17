// The Item Inspector's hotkey actions: ids (frozen, global key `item-inspector.<id>`) and defaults.
import { ID } from './id';

export interface InspectorHotkey {
  id: string;
  /** Absent: unbound until the user picks a key. */
  defaultBinding?: string;
}

export const INSPECT_HOTKEY: InspectorHotkey = {
  id: 'inspect',
  defaultBinding: 'CommandOrControl+D',
};
// Installs updated from a version before these defaults keep Ctrl+Shift+D and an unbound minimal
// check (core/settings `OLDER_INSTALL_HOTKEYS`).
export const PRICE_HOTKEY: InspectorHotkey = {
  id: 'price-check',
  defaultBinding: 'Alt+Shift+F',
};
/** Price check in the minimal popup, whatever the popup style setting says. */
export const PRICE_MINIMAL_HOTKEY: InspectorHotkey = {
  id: 'price-check-minimal',
  defaultBinding: 'Alt+F',
};

/** The binding in effect: the user's override (null = unbound), else the default. */
export function boundKey(
  user: Readonly<Record<string, string | null>>,
  action: InspectorHotkey,
): string | null {
  const key = `${ID}.${action.id}`;
  return Object.hasOwn(user, key) ? (user[key] ?? null) : (action.defaultBinding ?? null);
}
