// Main window: the stash highlight synced store. Learns quad tabs into settings.
import { needsQuadTab } from '@uberexile/domain/stash';
import { useSettings } from '@/core/settings';
import { createSyncedStore } from '@/core/sync';
import {
  rememberQuadTab,
  STASH_HIGHLIGHT_STORE,
  type StashHighlightState,
  stashHighlightReducers,
} from './stash';

export const stashHighlight = createSyncedStore(
  STASH_HIGHLIGHT_STORE,
  { target: null, quadTabs: [], game: 'poe1' } as StashHighlightState,
  stashHighlightReducers,
);

/** Call once at startup. Returns a disposer. */
export function startStashHighlightSync(): () => void {
  const push = () => {
    const { stashQuadTabs, game } = useSettings.getState().settings;
    stashHighlight.useStore.setState({ quadTabs: stashQuadTabs, game });
  };
  push();
  const offSettings = useSettings.subscribe((s, prev) => {
    const a = s.settings;
    const b = prev.settings;
    if (a.stashQuadTabs !== b.stashQuadTabs || a.game !== b.game) push();
  });
  const offStore = stashHighlight.useStore.subscribe((s, prev) => {
    const t = s.target;
    if (!t || t === prev.target) return;
    const { game, stashQuadTabs } = useSettings.getState().settings;
    if (!needsQuadTab(game, t) || stashQuadTabs.includes(t.tab)) return;
    useSettings
      .getState()
      .update({ stashQuadTabs: rememberQuadTab(stashQuadTabs, t.tab) })
      .catch((e: unknown) => console.error('stash highlight: saving quad tab failed', e));
  });
  return () => {
    offSettings();
    offStore();
  };
}
