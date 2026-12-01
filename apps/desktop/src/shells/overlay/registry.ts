// The overlay window's widget-only registry. Each entry is a feature's `overlay.ts` export
// (`@/features/<id>/overlay`), never its main-window `index.ts`, so the overlay stays small.
import { type FeatureOverlay, type KeyedWidget, keyWidgets } from '@/core/widgets';

export const OVERLAY_FEATURES: readonly FeatureOverlay[] = [];

/** Every widget under its global key `<featureId>.<widgetId>`, in registry order. */
export const WIDGETS: readonly KeyedWidget[] = keyWidgets(OVERLAY_FEATURES);
