// Overlay-safe: the quick-view synced store contract (name, state, reducers). The overlay widget
// mirrors it; the main window hosts it (store.ts).
import type { MethodResult, SocketColors } from '@uberexile/domain/sockets';

export const QUICK_STORE = 'socket-helper';

export interface QuickContent {
  status: 'loading' | 'ready' | 'unavailable';
  title: string;
  desired: SocketColors | null;
  socketCount: number | null;
  best: MethodResult | null;
  /** Second-best, to show how close it is. */
  runnerUp: MethodResult | null;
  message?: string;
}

export interface QuickState {
  view: (QuickContent & { seq: number }) | null;
  seq: number;
}

export const INITIAL_QUICK_STATE: QuickState = { view: null, seq: 0 };

export const quickReducers = {
  show: (s: QuickState, content: QuickContent): QuickState => {
    const seq = s.seq + 1;
    return { seq, view: { ...content, seq } };
  },
  update: (s: QuickState, res: { seq: number; content: QuickContent }): QuickState =>
    s.view?.seq === res.seq ? { ...s, view: { ...res.content, seq: res.seq } } : s,
  close: (s: QuickState): QuickState => (s.view ? { ...s, view: null } : s),
};
