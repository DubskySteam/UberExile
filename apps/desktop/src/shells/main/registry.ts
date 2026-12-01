// The main-window feature registry. Adding a feature = one import + one array entry (sidebar
// order). The overlay window has its own widget-only registry.
import type { FeatureDefinition } from '@/core/feature';
import { dashboard } from '@/features/dashboard';
import { discordPresence } from '@/features/discord-presence';
import { hotkeys } from '@/features/hotkeys';
import { socketHelper } from '@/features/socket-helper';

export const FEATURES: readonly FeatureDefinition[] = [
  dashboard,
  socketHelper,
  hotkeys,
  discordPresence,
];

export function findFeature(id: string): FeatureDefinition | undefined {
  return FEATURES.find((f) => f.id === id);
}
