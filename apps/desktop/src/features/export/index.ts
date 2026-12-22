import { ImageDown } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { ID } from './id';
import { type ExportSettings, exportSettings } from './settings';
import { HeaderBar } from './ui/HeaderBar';
import { ExportPage } from './ui/Page';

export const exportFeature: FeatureDefinition<ExportSettings> = {
  id: ID,
  title: 'Export',
  icon: ImageDown,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'setup',
  Page: ExportPage,
  HeaderActions: HeaderBar,
  settings: exportSettings,
};
