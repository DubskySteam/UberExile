// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { StashGrid } from './ui/widgets/StashGrid';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'stash-grid',
      title: 'Stash cell highlight',
      description: 'Lights up the stash cell of a trade when you click its stash line.',
      summary: 'When you click a stash line',
      Component: StashGrid,
      defaultEnabled: true,
      defaultPosition: { x: 0.01, y: 0.17 },
      previewSize: { width: 0.225, height: 0.4 },
      passThrough: true,
    },
  ],
};
