// Overlay-safe. The settings-driven theme sync arrives with core/settings, in
// `core/theme/main.ts`, so the overlay never loads settings.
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
