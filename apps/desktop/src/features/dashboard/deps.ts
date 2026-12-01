// Real I/O for the map-runs recorder; tests inject fakes instead.
import { getLeague } from '@/core/game/main';
import { sessionStore } from '@/core/session/main';
import type { MapRunsDeps } from './map-runs-store';

export const appDeps: MapRunsDeps = {
  onSessionChange: (listener) => sessionStore.useStore.subscribe(listener),
  getLeague,
  now: Date.now,
};
