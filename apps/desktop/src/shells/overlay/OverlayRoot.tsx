import { useEffect } from 'react';
import { applyTheme, DEFAULT_THEME } from '@/core/theme';

/**
 * Overlay window root. Renders the widgets of `shells/overlay/registry.ts`; the window
 * itself stays hidden until the overlay service exists.
 */
export function OverlayRoot() {
  // Theme sync from the main window arrives with core/sync.
  useEffect(() => applyTheme(DEFAULT_THEME), []);
  return null;
}
