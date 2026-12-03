import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.item-inspector`.

const schema = z.object({
  /** Price popup closes itself after this many seconds; 0 = only Esc / ✕ / next check. */
  popupSeconds: z.number().int().min(0).max(120),
  /** Inspect items the user copies in game (their own Ctrl+C). Off by default. */
  watchClipboard: z.boolean(),
  /** What a copied item does (added without a version bump; missing → default). */
  watchAction: z.enum(['inspect', 'price']),
  /**
   * Where a check's result shows: the overlay popup, only the page, or the page with the app
   * brought to the front. Added without a version bump (missing → default), like the two above.
   */
  display: z.enum(['overlay', 'page', 'page-focus']),
  /** The popup moves by its header while it is shown, without edit mode (no version bump). */
  dragPopup: z.boolean(),
  /** Popup layout: price + item + listings, or just the price line and the mods (no version bump). */
  popupStyle: z.enum(['full', 'minimal']),
});
export type InspectorSettings = z.infer<typeof schema>;
export type ResultDisplay = InspectorSettings['display'];

export const inspectorSettings: FeatureSettingsDefinition<InspectorSettings> = {
  schema,
  defaults: {
    popupSeconds: 15,
    watchClipboard: false,
    watchAction: 'inspect',
    display: 'overlay',
    dragPopup: true,
    popupStyle: 'full',
  },
  version: 1,
};

export const inspectorSettingsOwner = { id: ID, settings: inspectorSettings };
