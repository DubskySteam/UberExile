// The main-window feature registry. Adding a feature = one import + one array entry (sidebar
// order). The overlay window has its own widget-only registry.
import type { FeatureDefinition } from '@/core/feature';

export const FEATURES: readonly FeatureDefinition[] = [];

export function findFeature(id: string): FeatureDefinition | undefined {
  return FEATURES.find((f) => f.id === id);
}
