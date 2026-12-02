// Browser preview boot: runs before src/main.tsx (vite.config.ts injects it in `--mode preview`).
// Fakes the Tauri runtime the app expects; the app's own commands go through ./fake-bindings.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { DEFAULT_APP_SETTINGS } from '@/core/settings/schema';
import { SETTINGS_FILE, SETTINGS_KEYS } from '@/core/storage/settings-file';
import { handlePluginCall, seedStore } from './plugins';
import { scenarioName, seedSettings } from './scenario';

mockWindows('main', 'overlay');
mockIPC((cmd, args) => handlePluginCall(cmd, args as Record<string, unknown> | undefined), {
  shouldMockEvents: true,
});

if (seedSettings) {
  seedStore(SETTINGS_FILE, {
    [SETTINGS_KEYS.app]: {
      ...DEFAULT_APP_SETTINGS,
      ...seedSettings,
      leagues: { ...DEFAULT_APP_SETTINGS.leagues, ...seedSettings.leagues },
      gameExePaths: { ...DEFAULT_APP_SETTINGS.gameExePaths, ...seedSettings.gameExePaths },
    },
  });
}

// `?page=<feature id | settings | dev>` opens that page instead of the start page.
const page = new URLSearchParams(location.search).get('page');
if (page) useNav.getState().go(page);

// Every page the main window can open, for the Playwright page checks (e2e/). The registry is
// loaded on call, so no feature module runs before the mocks above are in place.
Object.assign(window, {
  previewPages: async (): Promise<string[]> => {
    const { FEATURES } = await import('@/shells/main/registry');
    return [
      ...FEATURES.filter((f) => f.Page).map((f) => f.id),
      BUILTIN_PAGES.settings,
      BUILTIN_PAGES.dev,
    ];
  },
});

console.info(`[preview] scenario "${scenarioName}" (?scenario=live|fresh&page=<id>)`);
