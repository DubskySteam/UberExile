import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startErrorForwarding } from '@/core/diagnostics';
import { useSettings } from '@/core/settings';
import { dismissBootSplash, setBootProgress } from './shells/main/bootstrap/boot-splash';
import { runServices } from './shells/main/bootstrap/registry';
import { MAIN_SERVICES } from './shells/main/bootstrap/services';
import { MainShell } from './shells/main/layout/MainShell';
import './styles.css';

// Before the boot services run and the app renders, so their errors reach the app log (errors while
// the modules themselves load come earlier). The character names the player set are removed.
startErrorForwarding(() => Object.values(useSettings.getState().settings.characterNames));

const root = createRoot(document.getElementById('root') as HTMLElement);

runServices(MAIN_SERVICES, (done, total) => setBootProgress(done / total))
  .then((report) => {
    for (const f of report.failed) console.error(`boot: ${f.id} failed`, f.error);
    for (const s of report.skipped) console.warn(`boot: ${s.id} skipped (needs ${s.missing})`);
  })
  .catch((e: unknown) => console.error('boot failed', e))
  .finally(() => {
    root.render(
      <StrictMode>
        <MainShell />
      </StrictMode>,
    );
    // Also after a failed boot, so the app (and its error states) always shows.
    dismissBootSplash();
  });
