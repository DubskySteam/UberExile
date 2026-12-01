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
      Component: ZoneTimer,
      defaultEnabled: false,
      defaultPosition: { x: 0.4, y: 0.01 },
    },
  ],
};
