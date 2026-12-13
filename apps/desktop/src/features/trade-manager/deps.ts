// Real I/O for the trade manager; tests inject fakes instead.
import { sendChat } from '@/core/input';
import { flashTaskbar, playSound } from '@/core/notify';
import { getFeatureSettings, subscribeFeatureSettings, useSettings } from '@/core/settings';
import { tradeSettingsOwner } from './settings';
import type { TradeDeps } from './store';

export const appDeps: TradeDeps = {
  settings: () => getFeatureSettings(tradeSettingsOwner),
  subscribeSettings: (listener) => subscribeFeatureSettings(tradeSettingsOwner, listener),
  ownName: (game) => useSettings.getState().settings.characterNames[game],
  now: Date.now,
  sendChat,
  attention: { play: playSound, flash: () => void flashTaskbar() },
};
