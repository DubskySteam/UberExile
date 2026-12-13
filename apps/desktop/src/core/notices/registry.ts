import type { PageId } from '@/core/nav';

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

export const NOTICES: Readonly<Record<string, Notice>> = {};
