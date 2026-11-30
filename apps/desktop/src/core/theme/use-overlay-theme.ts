import { useEffect } from 'react';
import { useSynced } from '@/core/sync';
import { applyTheme, THEME_STORE, type ThemeState } from './themes';

/** Overlay window: follows the main window's theme via the synced store. */
export function useOverlayTheme(): void {
  const theme = useSynced<ThemeState, ThemeState['theme']>(THEME_STORE, (s) => s.theme);
  // Before the first snapshot the @theme defaults (ember) apply; don't force them over it.
  useEffect(() => {
    if (theme !== undefined) applyTheme(theme);
  }, [theme]);
}
