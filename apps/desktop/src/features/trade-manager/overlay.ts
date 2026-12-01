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
      Component: TradePanel,
      defaultEnabled: true,
      defaultPosition: { x: 0.02, y: 0.2 },
    },
  ],
};
