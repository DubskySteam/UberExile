import { useEffect } from 'react';
import { useSynced } from '@/core/sync';
import { applyFont } from './fonts';
import { applyTheme, THEME_STORE, type ThemeState } from './themes';

/** Overlay window: follows the main window's theme and font via the synced store. */
export function useOverlayTheme(): void {
  const theme = useSynced<ThemeState, ThemeState['theme']>(THEME_STORE, (s) => s.theme);
  const font = useSynced<ThemeState, ThemeState['font']>(THEME_STORE, (s) => s.font);
  // Before the first snapshot the @theme defaults (ember, Segoe UI) apply; don't force them.
  useEffect(() => {
    if (theme !== undefined) applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    if (font !== undefined) applyFont(font);
  }, [font]);
}
