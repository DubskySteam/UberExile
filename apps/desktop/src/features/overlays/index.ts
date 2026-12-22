import { Layers } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { overlay } from './overlay';
import { activateEditModeEscape, toggleEditMode } from './store';
import { HeaderBar } from './ui/HeaderBar';
import { OverlaysPage } from './ui/Page';
import { stashGridSettings } from './ui/StashGridSettings';

export const overlays: FeatureDefinition = {
  id: ID,
  title: 'Overlays',
  icon: Layers,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'setup',
  Page: OverlaysPage,
  HeaderActions: HeaderBar,
  overlayWidgets: overlay.overlayWidgets,
  widgetSettings: { 'stash-grid': stashGridSettings },
  hotkeyActions: [
    {
      id: 'edit-mode',
      title: 'Toggle overlay edit mode',
      sendsGameInput: false,
      run: toggleEditMode,
    },
  ],
  activate: () => activateEditModeEscape(),
};
