// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { TradePanel } from './ui/widgets/TradePanel';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'panel',
      title: 'Trades',
      description: 'Open trade whispers as cards with invite, trade and reply buttons.',
      Component: TradePanel,
      defaultEnabled: true,
      defaultPosition: { x: 0.02, y: 0.2 },
      previewSize: { width: 0.15, height: 0.24 },
    },
  ],
};
