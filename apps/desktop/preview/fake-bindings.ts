// Browser preview stand-in for src/core/ipc/bindings.ts (swapped in by vite.config.ts in
// `--mode preview`). Typed against the generated bindings: a command or event that is added,
// removed or changes its result type fails `pnpm typecheck` here.
import type * as Real from '../src/core/ipc/bindings';
import { emitEvent, fakeEvent, type RealEvents } from './bus';
import { fakeClipboard } from './plugins';
import { scenario, scenarioName } from './scenario';

export type * from '../src/core/ipc/bindings';

// The bindings must export no runtime values besides these two, or the preview would miss them.
const VALUE_EXPORTS: Record<keyof typeof Real, true> = { commands: true, events: true };
void VALUE_EXPORTS;

export const events: RealEvents = {
  logLines: fakeEvent('logLines'),
  logTailState: fakeEvent('logTailState'),
  overlayVisibility: fakeEvent('overlayVisibility'),
  overlayClickOutside: fakeEvent('overlayClickOutside'),
  gameWindow: fakeEvent('gameWindow'),
  hotkeyPressed: fakeEvent('hotkeyPressed'),
  hotkeyReleased: fakeEvent('hotkeyReleased'),
  discordRpcStatus: fakeEvent('discordRpcStatus'),
  netProbeSample: fakeEvent('netProbeSample'),
  netProbeDone: fakeEvent('netProbeDone'),
};

/** Logs a command the preview only pretends to run. Resolves like a unit command (null). */
const note = (what: string) => {
  console.info(`[preview] ${what}`);
  return null;
};
let overlayVisible = false;

export const commands: typeof Real.commands = {
  // The showcase is for screenshots of what players see: no "dev" tag.
  appInfo: async () => ({
    version: __APP_VERSION__,
    debug: import.meta.env.DEV && scenarioName !== 'showcase',
  }),
  appReady: async () => {},
  // The browser console already shows what the app would log.
  diagnosticsLog: async () => {},
  diagnosticsSnapshot: async () => ({
    os: 'Windows 11 24H2 (build 26200.7462)',
    recentErrors: [
      '[2026-12-17][15:51:26][webview::main][ERROR] unhandled rejection: Error: example error from the preview',
    ],
  }),
  diagnosticsOpenLogFolder: async () => note('open the log folder'),
  diagnosticsSetCrashReports: async (enabled) => {
    note(`crash reports ${enabled ? 'on' : 'off'}`);
    return enabled;
  },
  discordSetActivity: async () => {
    emitEvent('discordRpcStatus', { state: 'connected', message: null });
    return null;
  },
  discordClear: async () => {
    emitEvent('discordRpcStatus', { state: 'off', message: null });
  },
  dataStorageUsage: async () => [
    ...(
      [
        ['inspector-pins.json', 2_400],
        ['last-character.json', 164],
        ['leagues-cache.json', 1_247],
        ['map-history.json', 186_000],
        ['notices.json', 2],
        ['settings.json', 5_236],
        ['trade-history.json', 412_000],
      ] as const
    ).map(([name, bytes]) => ({ location: 'appData' as const, name, bytes, files: 1 })),
    { location: 'logs', name: '', bytes: 2_150_000, files: 3 },
    { location: 'webView', name: '', bytes: 61_400_000, files: 912 },
    { location: 'exports', name: '', bytes: 460_000, files: 3 },
  ],
  dataOpenFolder: async (location) => note(`open the ${location} folder`),
  exportSaveImage: async (name) => {
    note(`save export image ${name}.png`);
    return `C:\\Users\\you\\Pictures\\UberExile\\${name}.png`;
  },
  exportRevealImage: async (path) => note(`show ${path} in Explorer`),
  gameWindowState: async () => scenario.gameWindow,
  gameSendChat: async (text) => note(`chat: ${text}`),
  gameCopyItem: async () => {
    fakeClipboard.touch();
    return scenario.copiedItem;
  },
  clipboardSequence: async () => fakeClipboard.sequence(),
  gameLaunch: async (game) => {
    note(`launch ${game}`);
    return scenario.exePath;
  },
  gameKill: async () => note('kill game'),
  hotkeysSetBindings: async () => [],
  logDetectPath: async () => scenario.logPath,
  logTailStart: async (path) => {
    scenario.startLog(path);
    return null;
  },
  logTailStop: async () => scenario.stopLog(),
  logTailStatus: async () => scenario.logTail,
  netProbeStart: async (target, seconds) => scenario.probe(target, seconds),
  netProbeStop: async () => {
    scenario.stopProbe();
    return null;
  },
  overlaySetEnabled: async (enabled) => note(`overlay enabled: ${enabled}`),
  overlayToggle: async () => {
    overlayVisible = !overlayVisible;
    emitEvent('overlayVisibility', { visible: overlayVisible });
    return overlayVisible;
  },
  overlaySetHitRegions: async () => null,
  overlayWatchClicks: async () => null,
  windowSetAspectLock: async () => null,
};
