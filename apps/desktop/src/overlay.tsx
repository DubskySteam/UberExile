import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { reportCrash, startErrorForwarding } from '@/core/diagnostics';
import { commands } from '@/core/ipc';
import { createTauriTransport, startSyncMirror } from '@/core/sync';
import { ErrorBoundary } from '@/shared/ui';
import { OverlayRoot } from './shells/overlay/OverlayRoot';
import './styles.css';

// Overlay window entry. Everything it imports must stay overlay-safe: the boundary check fails
// when this closure reaches main-window code.

// First, so errors reach the app log. Settings aren't loaded here, so only the patterns are scrubbed.
startErrorForwarding();

// Mirror the main window's synced stores before the first render; every widget reads them.
startSyncMirror(createTauriTransport('main'));

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    {/* A broken overlay shows nothing rather than covering the game; the error is logged. */}
    <ErrorBoundary
      fallback={() => null}
      onError={(error, stack) => reportCrash('overlay window', error, stack)}
    >
      <OverlayRoot />
    </ErrorBoundary>
  </StrictMode>,
);

// Only a startup smoke run acts on this.
commands.appReady([]).catch((e: unknown) => console.error('app ready failed', e));
