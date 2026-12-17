// Browser preview boot: runs before src/main.tsx (vite.config.ts injects it in `--mode preview`).
// Fakes the Tauri runtime the app expects; the app's own commands go through ./fake-bindings.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { NOTICES_FILE } from '@/core/notices';
import { DEFAULT_APP_SETTINGS } from '@/core/settings/schema';
import { SETTINGS_FILE, SETTINGS_KEYS } from '@/core/storage/settings-file';
import { handleHttpCall } from './http';
import { marketResponse } from './market';
import { PAGE_VARIANTS, variantIds, withVariant } from './page-variants';
import { handlePluginCall, seedStore } from './plugins';
import { scenarioName, seedSettings } from './scenario';
import { showcaseFeatures, showcaseHotkeys, startShowcase } from './showcase';

mockWindows('main', 'overlay');
mockIPC((cmd, args) => handlePluginCall(cmd, args as Record<string, unknown> | undefined), {
  shouldMockEvents: true,
});

const showcase = scenarioName === 'showcase';

// plugin-http passes the request line in the invoke options, which mockIPC drops: route it first.
type Invoke = (cmd: string, args?: unknown, options?: unknown) => Promise<unknown>;
const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } })
  .__TAURI_INTERNALS__;
const mocked = internals.invoke;
internals.invoke = async (cmd, args, options) =>
  cmd.startsWith('plugin:http|')
    ? handleHttpCall(cmd, args, options as never, showcase ? marketResponse : null)
    : mocked(cmd, args, options);

const params = new URLSearchParams(location.search);
// `?page=<variant id>`: a page opened on one of its tabs (./page-variants).
const variant = PAGE_VARIANTS[params.get('page') ?? ''];

const features = withVariant(showcase ? showcaseFeatures : {}, variant);
const hasFeatures = Object.keys(features).length > 0;
if (seedSettings) {
  seedStore(SETTINGS_FILE, {
    [SETTINGS_KEYS.app]: {
      ...DEFAULT_APP_SETTINGS,
      ...seedSettings,
      // A seeded scenario is a player who uses the app already; only `fresh` sees the quick start.
      quickStart: { done: true },
      leagues: { ...DEFAULT_APP_SETTINGS.leagues, ...seedSettings.leagues },
      gameExePaths: { ...DEFAULT_APP_SETTINGS.gameExePaths, ...seedSettings.gameExePaths },
      ...(showcase ? { hotkeys: showcaseHotkeys } : {}),
    },
    ...(hasFeatures ? { [SETTINGS_KEYS.features]: features } : {}),
  });
} else if (hasFeatures) {
  seedStore(SETTINGS_FILE, { [SETTINGS_KEYS.features]: features });
}
if (showcase) startShowcase();
variant?.start?.();

// `?notice=<id>` queues that after-update notice (core/notices), to look at its card.
const notice = params.get('notice');
if (notice) seedStore(NOTICES_FILE, { pending: [notice] });

// `?page=<feature id | settings | dev>` opens that page instead of the start page.
const page = variant?.page ?? params.get('page');
if (page) useNav.getState().go(page);

// Every page the main window can open, for the Playwright page checks (e2e/). The registry is
// loaded on call, so no feature module runs before the mocks above are in place.
Object.assign(window, {
  previewPages: async (): Promise<string[]> => {
    const { FEATURES } = await import('@/shells/main/registry');
    return [
      ...FEATURES.filter((f) => f.Page).map((f) => f.id),
      ...variantIds(scenarioName),
      BUILTIN_PAGES.settings,
      BUILTIN_PAGES.dev,
    ];
  },
});

console.info(
  `[preview] scenario "${scenarioName}" (?scenario=live|fresh|showcase|poe2&page=<id | variant id>&notice=<id>)`,
);
