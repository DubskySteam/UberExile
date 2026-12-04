import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.item-inspector`.

/** Old default of `popupSeconds`; version 2 moves it to 0 (no auto-close). */
const V1_POPUP_SECONDS = 15;

const schema = z.object({
  /** Price popup closes itself after this many seconds; 0 = never on its own. */
  popupSeconds: z.number().int().min(0).max(120),
  /**
   * What else closes the popup (Esc, ✕ and the next check always do): letting go of the hotkey
   * that opened it, a left click outside it, or nothing (added without a version bump).
   */
  popupClose: z.enum(['release', 'click', 'manual']),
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
export type PopupClose = InspectorSettings['popupClose'];

/** v1 → v2: the untouched old auto-close default (15 s) becomes 0; a chosen value stays. */
export function migrateInspectorSettings(old: unknown, fromVersion: number): unknown {
  if (fromVersion !== 1 || typeof old !== 'object' || old === null) return old;
  const v = old as Record<string, unknown>;
  return v.popupSeconds === V1_POPUP_SECONDS ? { ...v, popupSeconds: 0 } : v;
}

export const inspectorSettings: FeatureSettingsDefinition<InspectorSettings> = {
  schema,
  defaults: {
    popupSeconds: 0,
    popupClose: 'release',
    watchClipboard: false,
    watchAction: 'inspect',
    display: 'overlay',
    dragPopup: true,
    popupStyle: 'full',
  },
  version: 2,
  migrate: migrateInspectorSettings,
};

export const inspectorSettingsOwner = { id: ID, settings: inspectorSettings };
