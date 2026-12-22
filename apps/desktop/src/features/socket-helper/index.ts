import { Palette } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { overlay } from './overlay';
import { type SocketSettings, socketSettings } from './settings';
import { quickView, startQuickViewLifecycle } from './store';
import { HeaderBar } from './ui/HeaderBar';
import { SocketHelperPage } from './ui/Page';

export const socketHelper: FeatureDefinition<SocketSettings> = {
  id: ID,
  title: 'Socket Helper',
  icon: Palette,
  // Socket colours exist only in PoE1: on PoE2 the page, hotkey, widget and activate are off.
  games: ['poe1'],
  status: 'beta',
  group: 'crafting',
  Page: SocketHelperPage,
  HeaderActions: HeaderBar,
  settings: socketSettings,
  overlayWidgets: overlay.overlayWidgets,
  hotkeyActions: [
    {
      id: 'quick-view',
      title: 'Socket colours for hovered item',
      defaultBinding: 'CommandOrControl+Alt+S',
      // ToS: one Ctrl+C (client-only copy) per press.
      sendsGameInput: true,
      run: () => quickView(),
    },
  ],
  activate: () => startQuickViewLifecycle(),
};
