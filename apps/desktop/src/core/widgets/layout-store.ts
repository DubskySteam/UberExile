// Main window: mirrors `settings.overlayWidgets` into a synced store the overlay renders from.
// The overlay edits it in edit mode; those changes are written back to settings.
import { useSettings } from '@/core/settings';
import { createSyncedStore } from '@/core/sync';
import { layoutReducers } from './edit';
import { OVERLAY_LAYOUT_STORE, type OverlayLayoutState } from './layout';

export const overlayLayout = createSyncedStore(
  OVERLAY_LAYOUT_STORE,
  { widgets: {}, editing: false } as OverlayLayoutState,
  layoutReducers,
);

export const isOverlayEditing = () => overlayLayout.getState().editing;
export const setOverlayEditing = (editing: boolean) =>
  overlayLayout.dispatch('setEditing', editing);

/** Pushes the current prefs and keeps settings and the store in sync. Returns a disposer. */
export function startOverlayLayoutSync(): () => void {
  const push = () =>
    overlayLayout.useStore.setState({ widgets: useSettings.getState().settings.overlayWidgets });
  push();
  const offSettings = useSettings.subscribe((s, prev) => {
    if (s.settings.overlayWidgets !== prev.settings.overlayWidgets) push();
  });
  // Edit-mode changes (from the overlay) → settings. Reference check stops the echo.
  const offStore = overlayLayout.useStore.subscribe((s, prev) => {
    if (s.widgets === prev.widgets) return;
    if (s.widgets === useSettings.getState().settings.overlayWidgets) return;
    useSettings
      .getState()
      .update({ overlayWidgets: s.widgets })
      .catch((e: unknown) => console.error('overlay: saving widget layout failed', e));
  });
  return () => {
    offSettings();
    offStore();
  };
}
