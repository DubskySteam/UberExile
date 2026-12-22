import { Timer } from 'lucide-react';
import { registerLeagueData } from '@/core/data/main';
import type { FeatureDefinition } from '@/core/feature';
import { appDeps } from './deps';
import { ID } from './id';
import { activateSplits, splitsLeagueData, splitsStore } from './runs-store';
import { type SplitsSettings, splitsSettings } from './settings';
import { HeaderBar } from './ui/HeaderBar';
import { CampaignSplitsPage } from './ui/Page';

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
  activate(ctx) {
    const stop = activateSplits(ctx, appDeps);
    const stopLeagueData = registerLeagueData(splitsLeagueData(splitsStore));
    return () => {
      stopLeagueData();
      stop();
    };
  },
};
