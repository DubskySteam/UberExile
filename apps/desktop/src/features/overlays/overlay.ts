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
      Component: StashGrid,
      defaultEnabled: true,
      defaultPosition: { x: 0.01, y: 0.17 },
      passThrough: true,
    },
  ],
};
