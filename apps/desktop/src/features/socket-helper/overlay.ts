// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { QuickView } from './ui/widgets/QuickView';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'quick-view',
      title: 'Socket colours',
      description: 'The best way to colour sockets for the hovered item, from its hotkey.',
      summary: 'After its hotkey',
      Component: QuickView,
      defaultEnabled: true,
      defaultPosition: { x: 0.42, y: 0.55 },
      previewSize: { width: 0.15, height: 0.11 },
    },
  ],
};
