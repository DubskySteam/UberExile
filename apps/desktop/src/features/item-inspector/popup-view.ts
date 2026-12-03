// Main window: keeps the popup's view options (synced store) in step with the feature settings,
// so the overlay never reads settings itself.
import { getFeatureSettings, subscribeFeatureSettings } from '@/core/settings';
import { type InspectorSettings, inspectorSettingsOwner } from './settings';
import type { PopupView } from './state';
import { inspectorStore } from './store';

export const popupView = (s: Pick<InspectorSettings, 'dragPopup'>): PopupView => ({
  drag: s.dragPopup,
});

/** Pushes the current options and every change. Returns a disposer. */
export function startPopupView(): () => void {
  const push = (s: InspectorSettings) => inspectorStore.dispatch('setView', popupView(s));
  push(getFeatureSettings(inspectorSettingsOwner));
  return subscribeFeatureSettings(inspectorSettingsOwner, push);
}
