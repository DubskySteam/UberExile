// Main window: keeps the popup's view options (synced store) in step with the feature settings
// and the price hotkey, so the overlay never reads settings itself.
import { formatAccelerator } from '@/core/hotkeys';
import { getFeatureSettings, subscribeFeatureSettings, useSettings } from '@/core/settings';
import { boundKey, PRICE_HOTKEY } from './hotkeys';
import { type InspectorSettings, inspectorSettingsOwner } from './settings';
import type { PopupView } from './state';
import { inspectorStore } from './store';

export function popupView(
  s: Pick<InspectorSettings, 'dragPopup' | 'popupStyle'>,
  hotkeys: Readonly<Record<string, string | null>>,
): PopupView {
  const key = boundKey(hotkeys, PRICE_HOTKEY);
  return {
    drag: s.dragPopup,
    priceKey: key === null ? null : formatAccelerator(key),
    style: s.popupStyle,
  };
}

/** Pushes the current options and every change. Returns a disposer. */
export function startPopupView(): () => void {
  const push = () =>
    inspectorStore.dispatch(
      'setView',
      popupView(
        getFeatureSettings(inspectorSettingsOwner),
        useSettings.getState().settings.hotkeys,
      ),
    );
  push();
  const offFeature = subscribeFeatureSettings(inspectorSettingsOwner, push);
  const offApp = useSettings.subscribe((s, prev) => {
    if (s.settings.hotkeys !== prev.settings.hotkeys) push();
  });
  return () => {
    offFeature();
    offApp();
  };
}
