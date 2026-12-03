// The Item Inspector's hotkey actions: ids (frozen, global key `item-inspector.<id>`) and defaults.
import { ID } from './id';

export interface InspectorHotkey {
  id: string;
  defaultBinding: string;
}

export const INSPECT_HOTKEY: InspectorHotkey = {
  id: 'inspect',
  defaultBinding: 'CommandOrControl+D',
};
export const PRICE_HOTKEY: InspectorHotkey = {
  id: 'price-check',
  defaultBinding: 'CommandOrControl+Shift+D',
};

/** The binding in effect: the user's override (null = unbound), else the default. */
export function boundKey(
  user: Readonly<Record<string, string | null>>,
  action: InspectorHotkey,
): string | null {
  const key = `${ID}.${action.id}`;
  return Object.hasOwn(user, key) ? (user[key] ?? null) : action.defaultBinding;
}
