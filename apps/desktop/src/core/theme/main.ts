// Main window only (pulls in settings): applies the theme setting and mirrors it to the overlay.
import { useSettings } from '@/core/settings';
import { createSyncedStore } from '@/core/sync';
import { applyTheme, DEFAULT_THEME, THEME_STORE, type ThemeState } from './themes';

export const themeStore = createSyncedStore(
  THEME_STORE,
  { theme: DEFAULT_THEME } as ThemeState,
  {},
);

/** Call once at startup, after loadSettings(). Returns a disposer. */
export function startThemeSync(): () => void {
  const push = () => {
    const { theme } = useSettings.getState().settings;
    applyTheme(theme);
    themeStore.useStore.setState({ theme });
  };
  push();
  return useSettings.subscribe((s, prev) => {
    if (s.settings.theme !== prev.settings.theme) push();
  });
}
