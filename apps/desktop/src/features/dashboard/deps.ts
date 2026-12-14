// Real I/O for the map-runs recorder and the widget sync; tests inject fakes instead.
import { getLeague } from '@/core/game/main';
import { displayedCharacter, lastCharacterStore, sessionStore } from '@/core/session/main';
import { getFeatureSettings, subscribeFeatureSettings } from '@/core/settings';
import type { MapRunsDeps } from './map-runs-store';
import { dashboardSettingsOwner } from './settings';
import type { WidgetSyncDeps } from './widget-store';

export const appDeps: MapRunsDeps = {
  onSessionChange: (listener) => sessionStore.useStore.subscribe(listener),
  getLeague,
  now: Date.now,
};

export const widgetDeps: WidgetSyncDeps = {
  getSettings: () => getFeatureSettings(dashboardSettingsOwner),
  onSettingsChange: (listener) => subscribeFeatureSettings(dashboardSettingsOwner, listener),
  getLevel: (game) =>
    displayedCharacter(sessionStore.getState(), lastCharacterStore.useStore.getState().value, game)
      ?.character.level ?? null,
  onCharacterChange: (listener) => {
    const offSession = sessionStore.useStore.subscribe(listener);
    const offStored = lastCharacterStore.useStore.subscribe(listener);
    return () => {
      offSession();
      offStored();
    };
  },
};
