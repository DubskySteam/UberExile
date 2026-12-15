import { Handshake } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { appDeps } from './deps';
import { ID } from './id';
import { overlay } from './overlay';
import { type TradeSettings, tradeSettings } from './settings';
import { activateTrades, useOpenTradeCount } from './store';
import { TradeManagerPage } from './ui/Page';
import { PageTabs } from './ui/PageTabs';
import { TradeSettingsPanel } from './ui/SettingsPanel';
import { tradePanelSettings } from './ui/WidgetSettings';

export const tradeManager: FeatureDefinition<TradeSettings> = {
  id: ID,
  title: 'Trade Manager',
  icon: Handshake,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'in-game',
  useNavCount: useOpenTradeCount,
  Page: TradeManagerPage,
  HeaderActions: PageTabs,
  settings: tradeSettings,
  SettingsPanel: TradeSettingsPanel,
  overlayWidgets: overlay.overlayWidgets,
  widgetSettings: { panel: tradePanelSettings },
  activate: (ctx) => activateTrades(ctx, appDeps),
};
