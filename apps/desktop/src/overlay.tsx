import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createTauriTransport, startSyncMirror } from '@/core/sync';
import { OverlayRoot } from './shells/overlay/OverlayRoot';
import './styles.css';

// Overlay window entry. Everything it imports must stay overlay-safe: the boundary check fails
// when this closure reaches main-window code.

// Mirror the main window's synced stores before the first render; every widget reads them.
startSyncMirror(createTauriTransport('main'));

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <OverlayRoot />
  </StrictMode>,
);
