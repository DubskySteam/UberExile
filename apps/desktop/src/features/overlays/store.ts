// Main window only: overlay edit mode lives in the shared layout store (core/widgets).
import { holdEscapeWhileOpen } from '@/core/hotkeys';
import { isOverlayEditing, overlayLayout, setOverlayEditing } from '@/core/widgets/main';

export const toggleEditMode = () => setOverlayEditing(!isOverlayEditing());

/** Esc leaves edit mode while the game is in front (the overlay handles Esc when it has focus). */
export function activateEditModeEscape(): () => void {
  return holdEscapeWhileOpen(
    isOverlayEditing,
    (listener) =>
      overlayLayout.useStore.subscribe((s, prev) => {
        if (s.editing !== prev.editing) listener();
      }),
    () => setOverlayEditing(false),
  );
}
