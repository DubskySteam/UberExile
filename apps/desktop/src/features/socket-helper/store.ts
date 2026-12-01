// Main window only: importing this registers the synced quick-view store.
import { holdEscapeWhileOpen } from '@/core/hotkeys';
import { createSyncedStore } from '@/core/sync';
import { appDeps } from './deps';
import { type QuickViewDeps, runQuickView } from './quick-view';
import { INITIAL_QUICK_STATE, QUICK_STORE, type QuickState, quickReducers } from './state';

export const quickStore = createSyncedStore<QuickState, typeof quickReducers>(
  QUICK_STORE,
  INITIAL_QUICK_STATE,
  quickReducers,
);

/** One hotkey press = one copy of the hovered item. */
export async function quickView(deps: QuickViewDeps = appDeps): Promise<void> {
  quickStore.dispatch('show', {
    status: 'loading',
    title: 'Socket colours…',
    desired: null,
    socketCount: null,
    best: null,
    runnerUp: null,
  });
  const seq = quickStore.getState().seq;
  quickStore.dispatch('update', { seq, content: await runQuickView(deps) });
}

export const closeQuickView = () => quickStore.dispatch('close');

/** Auto-close after this long (the item inspector popup's timeout setting isn't shared). */
export const QUICK_AUTO_CLOSE_MS = 15_000;

/** Esc closes the quick-view (held only while open + game focused), plus auto-close. Returns a disposer. */
export function startQuickViewLifecycle(): () => void {
  const stopEscape = holdEscapeWhileOpen(
    () => quickStore.getState().view !== null,
    (listener) => quickStore.useStore.subscribe(listener),
    closeQuickView,
  );
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = quickStore.useStore.subscribe((s, prev) => {
    if (s.view?.seq === prev.view?.seq && s.view?.status === prev.view?.status) return;
    if (timer) clearTimeout(timer);
    timer =
      s.view && s.view.status !== 'loading'
        ? setTimeout(closeQuickView, QUICK_AUTO_CLOSE_MS)
        : null;
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
    stopEscape();
  };
}
