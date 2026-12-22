// Main window only: the feature runtime wired to the game setting and the log bus.
import { create } from 'zustand';
import { onLogEvent, onLogLines } from '@/core/log';
import { useSettings } from '@/core/settings';
import { type FeatureFailure, type FeatureRuntime, startFeatures } from './runtime';
import type { FeatureDefinition } from './types';

/** Feature id → why its `activate` failed, for the current game. The shell shows it on the page. */
export const useFeatureFailures = create<Record<string, string>>(() => ({}));

const toRecord = (failed: readonly FeatureFailure[]) =>
  Object.fromEntries(failed.map((f) => [f.id, f.message]));

/** Starts the registry's features for the current game (a boot service). */
export function startAppFeatures(features: readonly FeatureDefinition[]): FeatureRuntime {
  const runtime = startFeatures(features, {
    getGame: () => useSettings.getState().settings.game,
    onGameChange: (listener) =>
      useSettings.subscribe((s, prev) => {
        if (s.settings.game !== prev.settings.game) listener();
      }),
    onLogEvent,
    onLogLines,
    onStarted: (failed) => useFeatureFailures.setState(toRecord(failed), true),
  });
  return {
    ...runtime,
    stop() {
      runtime.stop();
      useFeatureFailures.setState({}, true);
    },
  };
}
