// Real I/O for the presence store; tests inject fakes instead.
import { useGameWindow } from '@/core/game';
import { getLeague, useLeagues } from '@/core/game/main';
import { commands, errorMessage, events } from '@/core/ipc';
import { sessionStore } from '@/core/session/main';
import { getFeatureSettings, subscribeFeatureSettings, useSettings } from '@/core/settings';
import { discordPresenceOwner } from './settings';
import type { PresenceDeps } from './store';

export const tauriPresenceDeps: PresenceDeps = {
  async setActivity(clientId, activity) {
    try {
      await commands.discordSetActivity(clientId, activity);
      return null;
    } catch (e) {
      const message = errorMessage(e);
      console.error(`discord presence: ${message}`);
      return message;
    }
  },
  async clear() {
    try {
      await commands.discordClear();
    } catch (e) {
      console.error(`discord presence: clear failed: ${errorMessage(e)}`);
    }
  },
  settings: () => getFeatureSettings(discordPresenceOwner),
  session: () => sessionStore.getState(),
  gameRunning: () => useGameWindow.getState().state !== 'notRunning',
  league: (game) => getLeague(game) || null,
  subscribe(listener) {
    const offs = [
      subscribeFeatureSettings(discordPresenceOwner, listener),
      useGameWindow.subscribe(listener),
      useSettings.subscribe(listener),
      useLeagues.subscribe(listener),
      sessionStore.useStore.subscribe(listener),
    ];
    return () => {
      for (const off of offs) off();
    };
  },
  listenStatus(listener) {
    const pending = events.discordRpcStatus.listen(({ payload }) => listener(payload));
    return () => void pending.then((unlisten) => unlisten());
  },
};
