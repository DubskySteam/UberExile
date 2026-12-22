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

/** What a page was asked to show when another page opened it, e.g. the image Export picks. */
export interface PageRequest {
  page: PageId;
  section: string;
}

interface NavState {
  page: PageId;
  /** Last opened Settings category (session only); null = the first one. */
  settingsSection: string | null;
  /** Waits until the opened page applies it and calls `clearRequest`. */
  request: PageRequest | null;
  /** Opens a page; `section` picks the Settings category, or what another page shows first. */
  go(page: PageId, section?: string): void;
  clearRequest(): void;
}

/**
 * The state after opening `page`. A request another page left unapplied (its page never opened)
 * is dropped once you go elsewhere, so it can't change that page on a much later visit.
 */
export function navigate(
  s: Pick<NavState, 'settingsSection' | 'request'>,
  page: PageId,
  section?: string,
): Pick<NavState, 'page' | 'settingsSection' | 'request'> {
  const request = s.request?.page === page ? s.request : null;
  if (section === undefined) return { page, settingsSection: s.settingsSection, request };
  if (page === BUILTIN_PAGES.settings) return { page, settingsSection: section, request };
  return { page, settingsSection: s.settingsSection, request: { page, section } };
}

export const useNav = create<NavState>((set) => ({
  page: START_PAGE,
  settingsSection: null,
  request: null,
  go: (page, section) => set((s) => navigate(s, page, section)),
  clearRequest: () => set({ request: null }),
}));
