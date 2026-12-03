import { ScanSearch } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { startClipboardMode } from './clipboard-mode';
import { ID } from './id';
import { overlay } from './overlay';
import { startPins } from './pins';
import { startSearchRequests } from './popup-search';
import { startPopupView } from './popup-view';
import { type InspectorSettings, inspectorSettings } from './settings';
import {
  checkHovered,
  startDashboardRequests,
  startPopupLifecycle,
  startPriceRequests,
} from './store';
import { ItemInspectorPage } from './ui/Page';
import { InspectorSettingsPanel } from './ui/SettingsPanel';

export const itemInspector: FeatureDefinition<InspectorSettings> = {
  id: ID,
  title: 'Item Inspector',
  icon: ScanSearch,
  games: ['poe1', 'poe2'],
  status: 'beta',
  Page: ItemInspectorPage,
  settings: inspectorSettings,
  SettingsPanel: InspectorSettingsPanel,
  overlayWidgets: overlay.overlayWidgets,
  hotkeyActions: [
    {
      id: 'inspect',
      title: 'Show hovered item (no price)',
      defaultBinding: 'CommandOrControl+D',
      // One Ctrl+Alt+C (client-only advanced copy) per press. No HTTP.
      sendsGameInput: true,
      run: () => checkHovered('inspect'),
    },
    {
      id: 'price-check',
      title: 'Price check hovered item',
      defaultBinding: 'CommandOrControl+Shift+D',
      sendsGameInput: true,
      run: () => checkHovered('price'),
    },
  ],
  activate: () => {
    const stopPopup = startPopupLifecycle();
    const stopView = startPopupView();
    const stopSearch = startSearchRequests();
    const stopRequests = startPriceRequests();
    const stopDashboard = startDashboardRequests();
    const stopClipboard = startClipboardMode();
    // Pinned items survive restarts; nothing is fetched on load.
    const stopPins = startPins();
    return () => {
      stopPins();
      stopRequests();
      stopDashboard();
      stopClipboard();
      stopPopup();
      stopView();
      stopSearch();
    };
  },
};
