import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.item-inspector`.

/** Old default of `popupSeconds`; version 2 moves it to 0 (no auto-close). */
const V1_POPUP_SECONDS = 15;

const CLOSE = z.enum(['release', 'click', 'manual']);

const schema = z.object({
  /** Price popup closes itself after this many seconds; 0 = never on its own. */
  popupSeconds: z.number().int().min(0).max(120),
  /**
   * What else closes the full popup (Esc, ✕ and the next check always do): letting go of the
   * hotkey that opened it, a left click outside it, or nothing. Shared by both styles before v3.
   */
  popupClose: CLOSE,
  /** The same for the minimal popup (v3). */
  popupCloseMinimal: CLOSE,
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

/**
 * v1 → v2: the untouched old auto-close default (15 s) becomes 0; a chosen value stays.
 * v2 → v3: one close mode for both styles becomes one per style. The old default (`release`, or
 * none saved) takes the new defaults; a mode the user picked stays for both.
 */
export function migrateInspectorSettings(old: unknown, fromVersion: number): unknown {
  if (fromVersion >= 3 || typeof old !== 'object' || old === null) return old;
  let v = old as Record<string, unknown>;
  if (fromVersion === 1 && v.popupSeconds === V1_POPUP_SECONDS) v = { ...v, popupSeconds: 0 };
  const picked = v.popupClose === 'click' || v.popupClose === 'manual';
  return picked
    ? { ...v, popupCloseMinimal: v.popupClose }
    : { ...v, popupClose: 'click', popupCloseMinimal: 'release' };
}

/** The close mode for a popup shown in this style. */
export const closeModeFor = (
  style: InspectorSettings['popupStyle'],
  s: Pick<InspectorSettings, 'popupClose' | 'popupCloseMinimal'>,
): PopupClose => (style === 'minimal' ? s.popupCloseMinimal : s.popupClose);

export const inspectorSettings: FeatureSettingsDefinition<InspectorSettings> = {
  schema,
  defaults: {
    popupSeconds: 0,
    popupClose: 'click',
    popupCloseMinimal: 'release',
    watchClipboard: false,
    watchAction: 'inspect',
    display: 'overlay',
    dragPopup: true,
    popupStyle: 'full',
  },
  version: 3,
  migrate: migrateInspectorSettings,
};

export const inspectorSettingsOwner = { id: ID, settings: inspectorSettings };
