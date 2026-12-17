// "Report a bug" and "Copy diagnostics": the same report, opened as a GitHub issue or copied.
import { type BugReport, buildBugReport } from '@/core/diagnostics/main';
import { writeClipboard } from '@/core/input';
import { commands, errorMessage } from '@/core/ipc';
import { openExternal } from '@/core/net/main';
import { PROJECT } from '@/core/project';
import { useSettings } from '@/core/settings';
import { useAppInfo } from '../bootstrap/app-info';

export async function gatherBugReport(): Promise<BugReport> {
  let os = 'Windows (version unknown)';
  let errors: string[] = [];
  try {
    const snapshot = await commands.diagnosticsSnapshot();
    os = snapshot.os;
    errors = snapshot.recentErrors;
  } catch (e) {
    // Still worth reporting without them.
    console.warn(`bug report: no diagnostics from the app: ${errorMessage(e)}`);
  }
  const { settings } = useSettings.getState();
  return buildBugReport({
    repo: PROJECT.repo,
    version: useAppInfo.getState().info?.version ?? 'unknown',
    os,
    game: settings.game,
    errors,
    names: Object.values(settings.characterNames),
  });
}

/** Opens the bug form on GitHub with the diagnostics filled in (one browser tab per click). */
export async function openBugReport(): Promise<void> {
  await openExternal((await gatherBugReport()).url);
}

export async function copyDiagnostics(): Promise<void> {
  await writeClipboard((await gatherBugReport()).text);
}
