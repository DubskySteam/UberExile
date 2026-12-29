// Main-window services, started by runServices() before the first render.
// Order comes from `after`, not from the position in this list.
import { startAppFeatures } from '@/core/feature';
import { startGameWindowTracking } from '@/core/game';
import { startGameExeMemory, startGameFollow, startLeagueSync } from '@/core/game/main';
import { startHotkeys } from '@/core/hotkeys';
import { startLogBus, startLogPathSync, startLogTailState } from '@/core/log';
import { startHttpStatusSync, startNetMonitor } from '@/core/net/main';
import { loadNotices } from '@/core/notices';
import { startSessionSync } from '@/core/session/main';
import { loadSettings, useSettings } from '@/core/settings';
import { startStashHighlightSync } from '@/core/stash-highlight/main';
import { createTauriTransport, startSyncHost } from '@/core/sync';
import { startThemeSync } from '@/core/theme/main';
import { keyWidgets, useOverlayWidgetCatalog } from '@/core/widgets';
import { startOverlayLayoutSync } from '@/core/widgets/main';
import { FEATURES } from '../registry';
import { startUpdateCheck } from '../update/updater';
import { loadAppInfo } from './app-info';
import { startCrashReportSync } from './crash-reports';
import type { BootService } from './registry';
import { startWindowHiddenSync } from './window-hidden';
import { startWindowLockSync } from './window-lock';

const S = ['settings'];

export const MAIN_SERVICES: readonly BootService[] = [
  // Before settings: a settings migration may queue a notice.
  { id: 'notices', start: loadNotices },
  { id: 'settings', after: ['notices'], start: loadSettings },
  { id: 'app-info', start: loadAppInfo },
  // Applies the theme setting and mirrors it to the overlay window.
  { id: 'theme', after: S, start: startThemeSync },
  { id: 'window-lock', after: S, start: () => startWindowLockSync() },
  // Endless animations pause in the tray.
  { id: 'window-hidden', start: () => startWindowHiddenSync() },
  { id: 'crash-reports', after: S, start: () => startCrashReportSync() },

  // Synced stores the overlay mirrors; the host starts once they hold their first state.
  { id: 'overlay-layout', after: S, start: () => startOverlayLayoutSync(FEATURES) },
  { id: 'stash-highlight', after: S, start: startStashHighlightSync },
  { id: 'http-status', after: S, start: () => startHttpStatusSync() },
  { id: 'session', after: S, start: startSessionSync },
  {
    id: 'sync-host',
    after: ['theme', 'overlay-layout', 'stash-highlight', 'http-status', 'session'],
    start: () => startSyncHost(createTauriTransport('overlay')),
  },

  { id: 'log-bus', after: S, start: () => startLogBus(() => useSettings.getState().settings.game) },
  { id: 'net-monitor', after: S, start: startNetMonitor },
  { id: 'game-window', start: startGameWindowTracking },
  { id: 'game-exe', after: [...S, 'game-window'], start: startGameExeMemory },
  // The selected game follows the running one; features, log and league react to the switch.
  { id: 'game-follow', after: [...S, 'game-window'], start: () => startGameFollow() },
  { id: 'log-tail', start: startLogTailState },
  // Detecting the path starts tailing, so the bus and the tail state come first.
  {
    id: 'log-path',
    after: [...S, 'game-window', 'game-follow', 'log-bus', 'log-tail'],
    start: startLogPathSync,
  },
  { id: 'leagues', after: S, start: () => startLeagueSync() },

  // A new install: features add their starter content before the hotkeys register.
  {
    id: 'new-install',
    after: S,
    start: () => {
      if (useSettings.getState().settings.quickStart.done) return;
      for (const f of FEATURES) {
        // One feature's starter content failing must not keep the hotkeys from starting.
        try {
          f.onNewInstall?.();
        } catch (e) {
          console.error(`new install: ${f.id} failed`, e);
        }
      }
    },
  },
  { id: 'hotkeys', after: [...S, 'new-install'], start: () => startHotkeys(FEATURES) },
  // One check on start (if enabled), then every 6 h; skipped in dev builds.
  { id: 'update-check', after: S, start: () => startUpdateCheck() },
  {
    id: 'widget-catalog',
    start: () =>
      useOverlayWidgetCatalog.setState({
        widgets: keyWidgets(FEATURES),
        groups: Object.fromEntries(FEATURES.map((f) => [f.id, f.title])),
        icons: Object.fromEntries(FEATURES.map((f) => [f.id, f.icon])),
        settings: Object.fromEntries(
          FEATURES.flatMap((f) =>
            Object.entries(f.widgetSettings ?? {}).map(([id, s]) => [`${f.id}.${id}`, s]),
          ),
        ),
      }),
  },
  // Last: features subscribe to everything they use here. A game switch restarts them. The
  // latency monitor and the game exe memory are left out: no feature needs them to run.
  {
    id: 'features',
    after: [
      ...S,
      'log-path',
      'session',
      'sync-host',
      'hotkeys',
      'widget-catalog',
      'game-window',
      'game-follow',
      'leagues',
    ],
    start: () => {
      const runtime = startAppFeatures(FEATURES);
      return runtime.stop;
    },
  },
];
