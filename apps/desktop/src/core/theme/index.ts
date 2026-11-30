// Overlay-safe. The settings-driven theme sync is in `core/theme/main.ts` (main window only),
// so the overlay never loads settings.
export {
  applyTheme,
  DEFAULT_THEME,
  isThemeId,
  THEME_IDS,
  THEME_STORE,
  THEMES,
  type ThemeId,
  type ThemeMeta,
  type ThemeState,
} from './themes';
export { useOverlayTheme } from './use-overlay-theme';
