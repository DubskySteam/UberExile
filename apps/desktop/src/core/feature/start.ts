// Main window only: the feature runtime wired to the game setting and the log bus.
import { onLogEvent } from '@/core/log';
import { useSettings } from '@/core/settings';
import { type FeatureRuntime, startFeatures } from './runtime';
import type { FeatureDefinition } from './types';

/** Starts the registry's features for the current game (a boot service). */
export function startAppFeatures(features: readonly FeatureDefinition[]): FeatureRuntime {
  return startFeatures(features, {
    getGame: () => useSettings.getState().settings.game,
    onGameChange: (listener) =>
      useSettings.subscribe((s, prev) => {
        if (s.settings.game !== prev.settings.game) listener();
      }),
    onLogEvent,
  });
}
