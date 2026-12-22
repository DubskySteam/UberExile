import { Tags } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { type StashNamesSettings, stashNamesSettings } from './settings';
import { HeaderBar } from './ui/HeaderBar';
import { StashNamesPage } from './ui/Page';

export const stashNames: FeatureDefinition<StashNamesSettings> = {
  id: ID,
  title: 'Stash Names',
  icon: Tags,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'crafting',
  Page: StashNamesPage,
  HeaderActions: HeaderBar,
  settings: stashNamesSettings,
};
