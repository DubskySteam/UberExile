// Main window: the Item Inspector's hotkeys as the user sees them ("Ctrl+Shift+D"), for hints.
import { formatAccelerator } from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { boundKey, INSPECT_HOTKEY, PRICE_HOTKEY } from '../hotkeys';

/** null for an unbound action. */
export function useHotkeyLabels(): { inspect: string | null; price: string | null } {
  const user = useSettings((s) => s.settings.hotkeys);
  const label = (key: string | null) => (key === null ? null : formatAccelerator(key));
  return {
    inspect: label(boundKey(user, INSPECT_HOTKEY)),
    price: label(boundKey(user, PRICE_HOTKEY)),
  };
}
