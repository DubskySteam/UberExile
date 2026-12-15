import { LETTER_STYLE_IDS, MARK_IDS } from '@uberexile/domain/stash-names';
import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

export const MAX_TABS = 10;
export const MAX_TAB_TEXT = 32;

// Persisted under `features.stash-names`: the tab texts and the theme (marks and letters).
// Unknown ids (a mark or style removed later) fall back instead of resetting everything.
const schema = z.object({
  tabs: z.array(z.string().max(MAX_TAB_TEXT)).min(1).max(MAX_TABS),
  left: z.enum(MARK_IDS).catch('crown'),
  right: z.enum(MARK_IDS).catch('none'),
  style: z.enum(LETTER_STYLE_IDS).catch('small-caps'),
  /** The right mark follows the left one. */
  mirror: z.boolean(),
  /** Typed-in marks; non-empty overrides the picked mark. */
  customLeft: z.string().max(16),
  customRight: z.string().max(16),
});
export type StashNamesSettings = z.infer<typeof schema>;

export const DEFAULT_STASH_NAMES_SETTINGS: StashNamesSettings = {
  tabs: ['Currency', 'Waystones', 'Uniques', 'Gems', 'Runes', 'Charms', 'Fragments', 'Dump'],
  left: 'crown',
  right: 'none',
  style: 'small-caps',
  mirror: false,
  customLeft: '',
  customRight: '',
};

export const stashNamesSettings: FeatureSettingsDefinition<StashNamesSettings> = {
  schema,
  defaults: DEFAULT_STASH_NAMES_SETTINGS,
  version: 1,
};

/** Owner for `useFeatureSettings` (avoids importing the feature definition from the page). */
export const stashNamesOwner = { id: ID, settings: stashNamesSettings };
