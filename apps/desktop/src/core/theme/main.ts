// Main window only (pulls in settings): applies the theme and font settings and mirrors them to
// the overlay.
import { useSettings } from '@/core/settings';
import { createSyncedStore } from '@/core/sync';
import { applyFont, DEFAULT_FONT } from './fonts';
import { applyTheme, DEFAULT_THEME, THEME_STORE, type ThemeState } from './themes';

export const themeStore = createSyncedStore(
  THEME_STORE,
  { theme: DEFAULT_THEME, font: DEFAULT_FONT } as ThemeState,
  {},
);

/** Call once at startup, after loadSettings(). Returns a disposer. */
export function startThemeSync(): () => void {
  const push = () => {
    const { theme, font } = useSettings.getState().settings;
    applyTheme(theme);
    applyFont(font);
    themeStore.useStore.setState({ theme, font });
  };
  push();
  return useSettings.subscribe((s, prev) => {
    if (s.settings.theme !== prev.settings.theme || s.settings.font !== prev.settings.font) push();
  });
}
