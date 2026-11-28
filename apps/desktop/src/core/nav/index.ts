import { create } from 'zustand';

/** Main-window navigation. A page is a feature id, or one of the built-in pages. */
export type PageId = string;
export const BUILTIN_PAGES = { home: 'home', settings: 'settings' } as const;

interface NavState {
  page: PageId;
  go(page: PageId): void;
}

export const useNav = create<NavState>((set) => ({
  page: BUILTIN_PAGES.home,
  go: (page) => set({ page }),
}));
