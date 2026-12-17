import { afterEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];

vi.mock('react-dom/client', () => ({
  createRoot: () => ({ render: () => calls.push('render') }),
}));
vi.mock('./shells/overlay/OverlayRoot', () => ({ OverlayRoot: () => null }));
vi.mock('./styles.css', () => ({}));
vi.mock('@/core/diagnostics', () => ({
  startErrorForwarding: () => calls.push('errors'),
  reportCrash: () => {},
}));
vi.mock('@/core/sync', () => ({
  createTauriTransport: (target: string) => ({ target }),
  startSyncMirror: (t: { target: string }) => calls.push(`mirror:${t.target}`),
}));

afterEach(() => vi.unstubAllGlobals());

describe('overlay entry', () => {
  it('forwards errors, then mirrors the main window stores, then renders', async () => {
    vi.stubGlobal('document', { getElementById: () => ({}) });
    await import('./overlay');
    expect(calls).toEqual(['errors', 'mirror:main', 'render']);
  });
});
