// Real I/O for the campaign timer and its widget; tests inject fakes instead.
import { getLeague } from '@/core/game/main';
import { sessionStore } from '@/core/session/main';
import { getFeatureSettings, useSettings } from '@/core/settings';
import type { SplitsDeps } from './runs-store';
import { splitsSettingsOwner } from './settings';
import { campaignZone } from './view';
import type { WidgetSyncDeps } from './widget-sync';

export const appDeps: SplitsDeps = { getLeague };

export const widgetDeps: WidgetSyncDeps = {
  getLeague,
  getLayout: () => getFeatureSettings(splitsSettingsOwner).widgetLayout,
  getZone: () => campaignZone(sessionStore.getState()),
  onChange: (listener) => {
    // Settings hold the game, the league and the widget's shape.
    const offSettings = useSettings.subscribe(listener);
    const offSession = sessionStore.useStore.subscribe(listener);
    return () => {
      offSettings();
      offSession();
    };
  },
};
