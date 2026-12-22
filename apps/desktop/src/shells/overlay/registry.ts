// The overlay window's widget-only registry. Each entry is a feature's `overlay.ts` export
// (`@/features/<id>/overlay`), never its main-window `index.ts`, so the overlay stays small.
import { type FeatureOverlay, type KeyedWidget, keyWidgets } from '@/core/widgets';
import { overlay as campaignSplits } from '@/features/campaign-splits/overlay';
import { overlay as dashboard } from '@/features/dashboard/overlay';
import { overlay as itemInspector } from '@/features/item-inspector/overlay';
import { overlay as overlays } from '@/features/overlays/overlay';
import { overlay as socketHelper } from '@/features/socket-helper/overlay';
import { overlay as tradeManager } from '@/features/trade-manager/overlay';

export const OVERLAY_FEATURES: readonly FeatureOverlay[] = [
  dashboard,
  tradeManager,
  itemInspector,
  campaignSplits,
  socketHelper,
  overlays,
];

/** Every widget under its global key `<featureId>.<widgetId>`, in registry order. */
export const WIDGETS: readonly KeyedWidget[] = keyWidgets(OVERLAY_FEATURES);
