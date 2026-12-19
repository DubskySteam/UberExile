import { create } from 'zustand';

/** Main-window navigation. A page is a feature id, or one of the built-in pages. */
export type PageId = string;
export const BUILTIN_PAGES = { settings: 'settings', dev: 'dev' } as const;

/** The page the app opens on, like 0.6. */
export const START_PAGE: PageId = 'dashboard';

/**
 * Built-in Settings categories. Features with a `SettingsPanel` get a category with their
 * feature id, so features can link to their own settings with `go('settings', id)`.
 */
export const SETTINGS_SECTIONS = {
  general: 'general',
  gameLog: 'game-log',
  network: 'network',
  updates: 'updates',
  data: 'data',
  help: 'help',
} as const;

interface NavState {
  page: PageId;
  /** Last opened Settings category (session only); null = the first one. */
  settingsSection: string | null;
  /** Opens a page; `section` also picks the Settings category. */
  go(page: PageId, section?: string): void;
}

export const useNav = create<NavState>((set) => ({
  page: START_PAGE,
  settingsSection: null,
  go: (page, section) => set(section === undefined ? { page } : { page, settingsSection: section }),
}));
