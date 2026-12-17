// Main window only: the session tracker wired to settings and the log bus.
import { onLogEvent } from '@/core/log';
import { useSettings } from '@/core/settings';
import { startLastCharacterMemory } from './last-character';
import { ownCharacterName, sessionStore, startSessionTracking } from './tracker';

/** Boot service: tracks the play session for the current game. Returns a disposer. */
export function startSessionSync(): () => void {
  const settings = () => useSettings.getState().settings;
  const stopTracking = startSessionTracking({
    getGame: () => settings().game,
    ownName: () => ownCharacterName(settings()),
    onGameChange: (listener) =>
      useSettings.subscribe((s, prev) => {
        if (s.settings.game !== prev.settings.game) listener();
      }),
    onLogEvent,
    now: Date.now,
  });
  const stopMemory = startLastCharacterMemory({
    game: () => settings().game,
    session: () => sessionStore.useStore.getState(),
    onSessionChange: (listener) => sessionStore.useStore.subscribe(listener),
    now: Date.now,
  });
  return () => {
    stopMemory();
    stopTracking();
  };
}
