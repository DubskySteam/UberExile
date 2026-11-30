import { create } from 'zustand';

/** Main-window navigation. A page is a feature id, or one of the built-in pages. */
export type PageId = string;
export const BUILTIN_PAGES = { home: 'home', settings: 'settings', dev: 'dev' } as const;

/**
 * Built-in Settings categories. Features with a `SettingsPanel` get a category with their
 * feature id, so features can link to their own settings with `go('settings', id)`.
 */
export const SETTINGS_SECTIONS = {
  general: 'general',
  gameLog: 'game-log',
  network: 'network',
  updates: 'updates',
} as const;

interface NavState {
  page: PageId;
  /** Last opened Settings category (session only); null = the first one. */
  settingsSection: string | null;
  /** Opens a page; `section` also picks the Settings category. */
  go(page: PageId, section?: string): void;
}

export const useNav = create<NavState>((set) => ({
  page: BUILTIN_PAGES.home,
  settingsSection: null,
  go: (page, section) => set(section === undefined ? { page } : { page, settingsSection: section }),
}));
