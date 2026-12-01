// Real I/O for the check flow and the popup lifecycle; tests inject fakes instead.
import type { NinjaType } from '@uberexile/domain/market';
import { getLeague } from '@/core/game/main';
import { DEFAULT_ESCAPE_DEPS } from '@/core/hotkeys';
import { copyHoveredItem } from '@/core/input';
import { useNav } from '@/core/nav';
import { queryClient } from '@/core/net/main';
import { bringToFront } from '@/core/notify';
import { getFeatureSettings, useSettings } from '@/core/settings';
import { ID } from './id';
import { appRareDeps, ninjaOverviewQuery } from './queries';
import { inspectorSettingsOwner } from './settings';
import type { CheckDeps, PopupLifecycleDeps } from './store';

export const appDeps: CheckDeps = {
  copy: (advanced) => copyHoveredItem(advanced),
  game: () => useSettings.getState().settings.game,
  league: (game) => getLeague(game),
  overview: (game, league, type: NinjaType) =>
    queryClient.fetchQuery(ninjaOverviewQuery(game, league, type)),
  now: () => new Date(),
  rare: appRareDeps,
  display: () => getFeatureSettings(inspectorSettingsOwner).display,
  reveal: () => {
    useNav.getState().go(ID);
    void bringToFront();
  },
};

export const lifecycleDeps: PopupLifecycleDeps = {
  ...DEFAULT_ESCAPE_DEPS,
  autoCloseMs: () => getFeatureSettings(inspectorSettingsOwner).popupSeconds * 1000,
};
