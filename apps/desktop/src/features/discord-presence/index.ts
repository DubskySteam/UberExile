import { MessageSquare } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { tauriPresenceDeps } from './deps';
import { ID } from './id';
import { type DiscordPresenceSettings, discordPresenceSettings } from './settings';
import { activateDiscordPresence } from './store';
import { DiscordPresencePage } from './ui/Page';

export const discordPresence: FeatureDefinition<DiscordPresenceSettings> = {
  id: ID,
  title: 'Discord Presence',
  icon: MessageSquare,
  games: ['poe1', 'poe2'],
  status: 'beta',
  group: 'setup',
  Page: DiscordPresencePage,
  settings: discordPresenceSettings,
  activate: (ctx) => activateDiscordPresence(ctx, tauriPresenceDeps),
};
