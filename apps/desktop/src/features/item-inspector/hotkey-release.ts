// Main window: "close when I let go of the hotkey". Remembers which popup each hotkey opened,
// and closes exactly that popup when the key is released. Never sends input.
import { getFeatureSettings } from '@/core/settings';
import { inspectorSettingsOwner, type PopupClose } from './settings';
import type { PopupStyle } from './state';
import { type CheckMode, checkHovered, closePopup, inspectorStore } from './store';

/** Hotkey id → seq of the popup its last press opened. */
const openedBy = new Map<string, number>();

type Check = (mode: CheckMode, style?: PopupStyle) => Promise<void>;

/**
 * Runs a hotkey check and remembers its popup. The popup shows synchronously (before the copy
 * is awaited), so its seq is known by the time the key can be released.
 */
export function checkFromHotkey(
  hotkey: string,
  mode: CheckMode,
  style?: PopupStyle,
  check: Check = (m, s) => checkHovered(m, undefined, s),
): Promise<void> {
  const before = inspectorStore.getState().seq;
  const done = check(mode, style);
  const { seq, popup } = inspectorStore.getState();
  // Page display opens no popup: nothing to close on release.
  if (seq !== before && popup?.seq === seq) openedBy.set(hotkey, seq);
  else openedBy.delete(hotkey);
  return done;
}

/** The hotkey was let go: close the popup it opened (if still shown) in `release` mode. */
export function releaseHotkey(
  hotkey: string,
  closeOn: () => PopupClose = () => getFeatureSettings(inspectorSettingsOwner).popupClose,
): void {
  const seq = openedBy.get(hotkey);
  openedBy.delete(hotkey);
  if (seq === undefined || closeOn() !== 'release') return;
  // A newer popup (another hotkey, the clipboard watch) is not this key's to close.
  if (inspectorStore.getState().popup?.seq === seq) closePopup();
}
