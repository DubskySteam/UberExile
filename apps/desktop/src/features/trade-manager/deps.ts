// Real I/O for the trade manager; tests inject fakes instead.
import { sendChat } from '@/core/input';
import { flashTaskbar, playChime } from '@/core/notify';
import { getFeatureSettings, subscribeFeatureSettings, useSettings } from '@/core/settings';
import { tradeSettingsOwner } from './settings';
import type { TradeDeps } from './store';

export const appDeps: TradeDeps = {
  settings: () => getFeatureSettings(tradeSettingsOwner),
  subscribeSettings: (listener) => subscribeFeatureSettings(tradeSettingsOwner, listener),
  ownName: () => useSettings.getState().settings.characterName,
  now: Date.now,
  sendChat,
  attention: { chime: playChime, flash: () => void flashTaskbar() },
};
