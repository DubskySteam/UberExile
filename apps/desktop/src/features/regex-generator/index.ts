import { Regex } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { type RegexSettings, regexSettings } from './settings';
import { RegexGeneratorPage } from './ui/Page';
import { PageTabs } from './ui/PageTabs';

export const regexGenerator: FeatureDefinition<RegexSettings> = {
  id: ID,
  title: 'Regex Generator',
  icon: Regex,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'crafting',
  Page: RegexGeneratorPage,
  HeaderActions: PageTabs,
  settings: regexSettings,
};
