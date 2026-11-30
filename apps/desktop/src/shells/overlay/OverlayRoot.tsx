import { useOverlayTheme } from '@/core/theme';

/**
 * Overlay window root. Renders the widgets of `shells/overlay/registry.ts`; the window
 * itself stays hidden until the overlay service exists.
 */
export function OverlayRoot() {
  useOverlayTheme();
  return null;
}
