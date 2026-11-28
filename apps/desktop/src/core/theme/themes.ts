// Colour themes. Palettes live in styles.css as `:root[data-theme="<id>"]` overrides of
// the design tokens; this file only knows ids + labels. Safe to import from any window.

export const THEME_IDS = ['ember', 'abyss', 'void'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = 'ember';

/** Synced store carrying the active theme to the overlay window. */
export const THEME_STORE = 'core.theme';

export interface ThemeState {
  theme: ThemeId;
}

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  description: string;
}

export const THEMES: readonly ThemeMeta[] = [
  { id: 'ember', label: 'Ember', description: 'Warm charcoal with gold accents' },
  { id: 'abyss', label: 'Abyss', description: 'Midnight blue with ice-cyan accents' },
  { id: 'void', label: 'Void', description: 'Deep violet with amethyst accents' },
];

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}

/** Sets `data-theme` on <html>; unknown values fall back to the default theme. */
export function applyTheme(theme: unknown, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = isThemeId(theme) ? theme : DEFAULT_THEME;
}
