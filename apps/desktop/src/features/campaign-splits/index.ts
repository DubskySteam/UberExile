import { Timer } from 'lucide-react';
import { registerLeagueData } from '@/core/data/main';
import { publishExportData } from '@/core/export/main';
import type { FeatureDefinition } from '@/core/feature';
import { appDeps, widgetDeps } from './deps';
import { ID } from './id';
import { overlay } from './overlay';
import { activateSplits, splitsLeagueData, splitsStore } from './runs-store';
import { type SplitsSettings, splitsSettings } from './settings';
import { activateCampaignShare } from './share';
import { HeaderBar } from './ui/HeaderBar';
import { CampaignSplitsPage } from './ui/Page';
import { splitsWidgetSettings } from './ui/WidgetSettings';
import { activateWidgetSync } from './widget-sync';

export const campaignSplits: FeatureDefinition<SplitsSettings> = {
  id: ID,
  title: 'Campaign Splits',
  icon: Timer,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'in-game',
  Page: CampaignSplitsPage,
  HeaderActions: HeaderBar,
  settings: splitsSettings,
  overlayWidgets: overlay.overlayWidgets,
  widgetSettings: { run: splitsWidgetSettings },
  activate(ctx) {
    const stop = activateSplits(ctx, appDeps);
    const stopWidget = activateWidgetSync(ctx, widgetDeps);
    const stopShare = activateCampaignShare(ctx);
    const stopExport = publishExportData('campaignRuns', splitsStore);
    const stopLeagueData = registerLeagueData(splitsLeagueData(splitsStore));
    return () => {
      stopLeagueData();
      stopShare();
      stopWidget();
      stopExport();
      stop();
    };
  },
};
