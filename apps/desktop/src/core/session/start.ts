// Main window only: the session tracker wired to settings and the log bus.
import { onLogEvent } from '@/core/log';
import { useSettings } from '@/core/settings';
import { startSessionTracking } from './tracker';

/** Boot service: tracks the play session for the current game. Returns a disposer. */
export function startSessionSync(): () => void {
  const settings = () => useSettings.getState().settings;
  return startSessionTracking({
    getGame: () => settings().game,
    ownName: () => settings().characterName,
    onGameChange: (listener) =>
      useSettings.subscribe((s, prev) => {
        if (s.settings.game !== prev.settings.game) listener();
      }),
    onLogEvent,
    now: Date.now,
  });
}
