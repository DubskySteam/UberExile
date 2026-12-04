// Main window: the close mode of the popup shown now. Its style (its hotkey's, else the
// `popupStyle` setting) picks the full or the minimal popup's setting.
import { getFeatureSettings } from '@/core/settings';
import { closeModeFor, inspectorSettingsOwner, type PopupClose } from './settings';
import { inspectorStore } from './store';

export function shownPopupClose(): PopupClose {
  const s = getFeatureSettings(inspectorSettingsOwner);
  return closeModeFor(inspectorStore.getState().popup?.style ?? s.popupStyle, s);
}
