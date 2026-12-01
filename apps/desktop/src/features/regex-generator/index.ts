import { Regex } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { type RegexSettings, regexSettings } from './settings';
import { RegexGeneratorPage } from './ui/Page';

// PoE1 only until PoE2 search data exists (the domain builders throw for poe2).
export const regexGenerator: FeatureDefinition<RegexSettings> = {
  id: ID,
  title: 'Regex Generator',
  icon: Regex,
  games: ['poe1'],
  status: 'beta',
  Page: RegexGeneratorPage,
  settings: regexSettings,
};
