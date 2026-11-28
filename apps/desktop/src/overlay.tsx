import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OverlayRoot } from './shells/overlay/OverlayRoot';
import './styles.css';

// Overlay window entry. Everything it imports must stay overlay-safe: the boundary check fails
// when this closure reaches main-window code.
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <OverlayRoot />
  </StrictMode>,
);
