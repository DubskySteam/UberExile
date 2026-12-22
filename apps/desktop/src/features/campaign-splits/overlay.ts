// Overlay window entry for this feature: widget definitions only.
import type { FeatureOverlay } from '@/core/widgets';
import { ID } from './id';
import { SplitsWidget } from './ui/widgets/SplitsWidget';

export const overlay: FeatureOverlay = {
  id: ID,
  overlayWidgets: [
    {
      id: 'run',
      title: 'Campaign run',
      description:
        'The run in progress, or the next one getting ready: its clock, the gap to your best run and the last acts.',
      Component: SplitsWidget,
      defaultEnabled: false,
      defaultPosition: { x: 0.01, y: 0.25 },
      previewSize: { width: 0.16, height: 0.22 },
    },
  ],
};
