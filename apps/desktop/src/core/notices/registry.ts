import { BUILTIN_PAGES, type PageId, SETTINGS_SECTIONS } from '@/core/nav';

// Notices shown once after an update that changed or dropped stored data. Ids are frozen once
// shipped: a queued id that is no longer here is dropped without being shown.

export interface NoticeAction {
  label: string;
  page: PageId;
  /** Settings category when `page` is Settings. */
  section?: string;
}

export interface Notice {
  title: string;
  /** Plain words: what changed and what the player should do now. */
  body: string;
  action?: NoticeAction;
}

/** Settings: the one character name became one per game (copied to both). */
export const CHARACTER_NAMES_NOTICE = 'character-names-per-game';

export const NOTICES: Readonly<Record<string, Notice>> = {
  [CHARACTER_NAMES_NOTICE]: {
    title: 'Character names are now per game',
    body: 'Your character name was copied to both Path of Exile 1 and 2. If you play the other game with a different character, change its name in Settings; otherwise that game ignores your own level-ups and deaths.',
    action: {
      label: 'Open Settings',
      page: BUILTIN_PAGES.settings,
      section: SETTINGS_SECTIONS.general,
    },
  },
};
