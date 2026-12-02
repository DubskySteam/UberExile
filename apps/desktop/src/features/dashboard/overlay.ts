// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { ZoneTimer } from './ui/widgets/ZoneTimer';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'zone-timer',
      title: 'Zone timer',
      description: 'The current zone and how long you have been in it.',
      Component: ZoneTimer,
      defaultEnabled: false,
      defaultPosition: { x: 0.4, y: 0.01 },
      previewSize: { width: 0.1, height: 0.04 },
    },
  ],
};
