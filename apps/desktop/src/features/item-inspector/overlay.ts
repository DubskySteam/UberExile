// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { PricePopup } from './ui/widgets/PricePopup';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'popup',
      title: 'Item check',
      description: 'The item card and its price after an item check hotkey.',
      summary: 'After its hotkey',
      Component: PricePopup,
      defaultEnabled: true,
      defaultPosition: { x: 0.42, y: 0.3 },
      previewSize: { width: 0.18, height: 0.3 },
    },
  ],
};
