import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { reportCrash, startErrorForwarding } from '@/core/diagnostics';
import { commands } from '@/core/ipc';
import { useSettings } from '@/core/settings';
import { Button, EmptyState, ErrorBoundary } from '@/shared/ui';
import { dismissBootSplash, setBootProgress } from './shells/main/bootstrap/boot-splash';
import { runServices } from './shells/main/bootstrap/registry';
import { MAIN_SERVICES } from './shells/main/bootstrap/services';
import { ReportBugButton } from './shells/main/help/ReportBugButton';
import { MainShell } from './shells/main/layout/MainShell';
import './styles.css';

// Before the boot services run and the app renders, so their errors reach the app log (errors while
// the modules themselves load come earlier). The character names the player set are removed.
startErrorForwarding(() => Object.values(useSettings.getState().settings.characterNames));

const root = createRoot(document.getElementById('root') as HTMLElement);
let failed: string[] = [];

runServices(MAIN_SERVICES, (done, total) => setBootProgress(done / total))
  .then((report) => {
    failed = report.failed.map((f) => f.id);
    for (const f of report.failed) console.error(`boot: ${f.id} failed`, f.error);
    for (const s of report.skipped) console.warn(`boot: ${s.id} skipped (needs ${s.missing})`);
  })
  .catch((e: unknown) => {
    failed = ['boot'];
    console.error('boot failed', e);
  })
  .finally(() => {
    root.render(
      <StrictMode>
        <ErrorBoundary
          fallback={(error) => <WindowError error={error} />}
          onError={(error, stack) => reportCrash('main window', error, stack)}
        >
          <MainShell />
        </ErrorBoundary>
      </StrictMode>,
    );
    // Also after a failed boot, so the app (and its error states) always shows.
    dismissBootSplash();
    // Only a startup smoke run acts on this.
    commands.appReady(failed).catch((e: unknown) => console.error('app ready failed', e));
  });

/** Last resort when the shell itself breaks: the error is logged, and a reload starts over. */
function WindowError({ error }: { error: Error }) {
  return (
    <div className="flex h-screen flex-col p-6">
      <EmptyState title="UberExile hit an error">
        <p>Reloading the window starts the app over. Your settings are kept.</p>
        <p className="mt-2 font-mono text-xs break-all">{error.message}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" onClick={() => window.location.reload()}>
            Reload window
          </Button>
          <ReportBugButton />
        </div>
      </EmptyState>
    </div>
  );
}
