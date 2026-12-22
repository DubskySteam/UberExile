// The main-window feature registry. Adding a feature = one import + one array entry (sidebar
// order). The overlay window has its own widget-only registry.
import type { FeatureDefinition } from '@/core/feature';
import { campaignSplits } from '@/features/campaign-splits';
import { dashboard } from '@/features/dashboard';
import { discordPresence } from '@/features/discord-presence';
import { exportFeature } from '@/features/export';
import { hotkeys } from '@/features/hotkeys';
import { itemInspector } from '@/features/item-inspector';
import { overlays } from '@/features/overlays';
import { regexGenerator } from '@/features/regex-generator';
import { socketHelper } from '@/features/socket-helper';
import { stashNames } from '@/features/stash-names';
import { tradeManager } from '@/features/trade-manager';

export const FEATURES: readonly FeatureDefinition[] = [
  dashboard,
  tradeManager,
  itemInspector,
  campaignSplits,
  regexGenerator,
  socketHelper,
  stashNames,
  hotkeys,
  overlays,
  discordPresence,
  exportFeature,
];

export function findFeature(id: string): FeatureDefinition | undefined {
  return FEATURES.find((f) => f.id === id);
}
