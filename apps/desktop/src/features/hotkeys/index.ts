import { Keyboard } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { customCommandActions } from './deps';
import { ID } from './id';
import { type HotkeysSettings, hotkeysSettings } from './settings';
import { HotkeysPage } from './ui/Page';

export const hotkeys: FeatureDefinition<HotkeysSettings> = {
  id: ID,
  title: 'Hotkeys',
  icon: Keyboard,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'setup',
  Page: HotkeysPage,
  settings: hotkeysSettings,
  // One action per custom chat command (ToS: one command per press).
  dynamicHotkeyActions: customCommandActions,
};
