// Opt-in crash reports: pushes the `diagnostics.crashReports` setting to Rust, which starts or
// stops the Sentry client. Rust also reads the setting at start, so a crash before this runs is
// covered; this keeps the two in step when the player flips the switch. Main window only.
import { commands } from '@/core/ipc';
import { useSettings } from '@/core/settings';

type SetCrashReports = (enabled: boolean) => Promise<unknown>;

const send = (set: SetCrashReports, enabled: boolean) =>
  set(enabled).catch((e: unknown) => console.error('crash reports: switching failed', e));

/** Call once at startup, after loadSettings(). Returns a disposer. */
export function startCrashReportSync(
  set: SetCrashReports = (enabled) => commands.diagnosticsSetCrashReports(enabled),
): () => void {
  const on = (s: ReturnType<typeof useSettings.getState>) => s.settings.diagnostics.crashReports;
  void send(set, on(useSettings.getState()));
  return useSettings.subscribe((s, prev) => {
    if (on(s) !== on(prev)) void send(set, on(s));
  });
}
