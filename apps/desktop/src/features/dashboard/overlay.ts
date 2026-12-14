// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { SessionWidget } from './ui/widgets/SessionWidget';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      // Was the zone timer; the key stays so existing layouts keep their spot.
      id: 'zone-timer',
      title: 'Zone and session',
      description:
        'The current zone and its time, with session numbers like deaths and maps per hour.',
      Component: SessionWidget,
      settingsInFeature: true,
      defaultEnabled: false,
      defaultPosition: { x: 0.4, y: 0.01 },
      previewSize: { width: 0.16, height: 0.05 },
    },
  ],
};
