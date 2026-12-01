// In-app updates via tauri-plugin-updater against the public uberexile-releases repo.
// Checking is one GET of latest.json; downloading and installing happen only on a user click.
// On Windows the plugin starts the installer and exits the app. While running, the app checks
// again every 6 h and remembers a "Later" per version, so the update pops up only once.
import { check, type DownloadEvent } from '@tauri-apps/plugin-updater';
import { create } from 'zustand';
import { errorMessage } from '@/core/ipc';
import { flashTaskbar } from '@/core/notify';
import { useSettings } from '@/core/settings';

export type UpdateStatus = 'idle' | 'checking' | 'current' | 'available' | 'installing' | 'error';

export interface UpdateState {
  status: UpdateStatus;
  /** Version of the available update. */
  version: string | null;
  notes: string | null;
  /** Download progress 0..1, null while unknown (no content length yet). */
  progress: number | null;
  error: string | null;
  /** Version the user answered "Later" for; its prompt stays hidden until a newer one appears. */
  dismissed: string | null;
}

/** What core needs from an available update; the plugin's `Update` satisfies it. */
export interface PendingUpdate {
  version: string;
  body?: string;
  downloadAndInstall(onEvent?: (e: DownloadEvent) => void): Promise<void>;
}

export type CheckFn = () => Promise<PendingUpdate | null>;

const INITIAL: UpdateState = {
  status: 'idle',
  version: null,
  notes: null,
  progress: null,
  error: null,
  dismissed: null,
};

/** Re-check interval while the app runs. One GET of our own latest.json each time. */
export const RECHECK_MS = 6 * 60 * 60 * 1000;

export const useUpdater = create<UpdateState>(() => INITIAL);

let checkFn: CheckFn = check;
let pending: PendingUpdate | null = null;
let inFlight: Promise<void> | null = null;
let recheckStarted = false;

/** Tests only: swap the plugin call for a fake and reset the state. */
export function setUpdateCheckForTests(fn: CheckFn): void {
  checkFn = fn;
  pending = null;
  inFlight = null;
  recheckStarted = false;
  useUpdater.setState(INITIAL, true);
}

/** One check. Concurrent calls share it; ignored while installing. */
export function checkForUpdate(): Promise<void> {
  if (useUpdater.getState().status === 'installing') return Promise.resolve();
  if (inFlight) return inFlight;
  useUpdater.setState({ status: 'checking', error: null });
  inFlight = checkFn()
    .then((u) => {
      pending = u;
      // `version` survives errors and is cleared by a "current" result, so this is per found version.
      const isNew = u !== null && u.version !== useUpdater.getState().version;
      useUpdater.setState(
        u
          ? { status: 'available', version: u.version, notes: u.body?.trim() || null }
          : { status: 'current', version: null, notes: null },
      );
      // A newly found version flashes the taskbar once (no-op when focused or hidden in the tray).
      if (isNew) void flashTaskbar();
    })
    .catch((e: unknown) => {
      // A failed re-check keeps an update that was already found (prompt and install stay usable).
      if (pending) useUpdater.setState({ status: 'available' });
      else useUpdater.setState({ status: 'error', error: errorMessage(e) });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Downloads and runs the installer of the update found by the last check. */
export async function installUpdate(): Promise<void> {
  const u = pending;
  if (!u || useUpdater.getState().status !== 'available') return;
  useUpdater.setState({ status: 'installing', progress: null, error: null });
  let total = 0;
  let done = 0;
  try {
    await u.downloadAndInstall((e) => {
      if (e.event === 'Started') total = e.data.contentLength ?? 0;
      else if (e.event === 'Progress') {
        done += e.data.chunkLength;
        if (total > 0) useUpdater.setState({ progress: Math.min(1, done / total) });
      } else useUpdater.setState({ progress: 1 });
    });
    // Windows normally exits inside the call. Still alive (installer cancelled): allow a retry.
    useUpdater.setState({ status: 'available', progress: null });
  } catch (e) {
    useUpdater.setState({ status: 'available', progress: null, error: errorMessage(e) });
  }
}

/** "Later" on the update prompt: hide it for this version (a newer one shows again). */
export function dismissUpdate(): void {
  const { version } = useUpdater.getState();
  if (version) useUpdater.setState({ dismissed: version });
}

/** True while the main-window prompt should show: an update is found and not put off. */
export function shouldPrompt(s: UpdateState): boolean {
  if (s.version === null || s.version === s.dismissed) return false;
  // 'checking' with a version = re-check of a found update: keep the prompt instead of flickering.
  return s.status === 'available' || s.status === 'installing' || s.status === 'checking';
}

/**
 * Sidebar badge: 'new' pulses until the user answers "Later", then 'seen' stays as a
 * quiet reminder; null = no update to install.
 */
export function updateBadge(s: UpdateState): 'new' | 'seen' | null {
  if (s.version === null || (s.status !== 'available' && s.status !== 'checking')) return null;
  return s.version === s.dismissed ? 'seen' : 'new';
}

/**
 * Main window start: one check when enabled, then one every RECHECK_MS while the setting stays on
 * and no update is already found. Dev builds skip it (no release matches them).
 */
export function startUpdateCheck(
  isDev: boolean = import.meta.env.DEV,
  every: (fn: () => void, ms: number) => unknown = setInterval,
): void {
  if (isDev || recheckStarted || !useSettings.getState().settings.updateCheckOnStart) return;
  recheckStarted = true;
  void checkForUpdate();
  every(() => {
    const { status } = useUpdater.getState();
    if (status === 'available' || status === 'installing') return;
    if (useSettings.getState().settings.updateCheckOnStart) void checkForUpdate();
  }, RECHECK_MS);
}
