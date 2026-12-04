// Main window: "close the popup on a left click outside it". The Rust click watch (a passive
// mouse hook: clicks still reach the game) runs only while a popup is shown in `click` mode
// (each popup style has its own mode).
import { commands, errorMessage, events } from '@/core/ipc';
import { subscribeFeatureSettings } from '@/core/settings';
import { shownPopupClose } from './popup-close';
import { inspectorSettingsOwner, type PopupClose } from './settings';
import { closePopup, inspectorStore } from './store';

export interface ClickCloseDeps {
  /** Close mode of the popup shown now (its style picks the setting). */
  closeOn(): PopupClose;
  /** The close mode may have changed. Returns a disposer. */
  onModeChange(listener: () => void): () => void;
  /** Starts / stops the Rust click watch. */
  watch(on: boolean): Promise<void>;
  /** A left click landed outside every overlay widget. Returns a disposer. */
  onClickOutside(listener: () => void): () => void;
}

export const clickCloseDeps: ClickCloseDeps = {
  closeOn: shownPopupClose,
  onModeChange: (listener) => subscribeFeatureSettings(inspectorSettingsOwner, () => listener()),
  watch: async (on) => {
    await commands.overlayWatchClicks(on);
  },
  onClickOutside(listener) {
    let off: (() => void) | null = null;
    let stopped = false;
    events.overlayClickOutside
      .listen(() => listener())
      .then((unlisten) => {
        if (stopped) unlisten();
        else off = unlisten;
      })
      .catch((e: unknown) => console.error(`item popup: click listen failed: ${errorMessage(e)}`));
    return () => {
      stopped = true;
      off?.();
    };
  },
};

/** Keeps the click watch in step with the popup and closes it on an outside click. Returns a disposer. */
export function startClickClose(deps: ClickCloseDeps = clickCloseDeps): () => void {
  let watching = false;
  // Calls run in order, so a quick open → close never leaves the hook running. A failed start
  // is logged and not retried until the popup closes and opens again.
  let queue = Promise.resolve();
  const setWatch = (on: boolean) => {
    if (on === watching) return;
    watching = on;
    queue = queue
      .then(() => deps.watch(on))
      .catch((e: unknown) => console.error(`item popup: click watch failed: ${errorMessage(e)}`));
  };
  const sync = () =>
    setWatch(inspectorStore.getState().popup !== null && deps.closeOn() === 'click');
  const offClick = deps.onClickOutside(() => {
    if (deps.closeOn() === 'click') closePopup();
  });
  const unsubscribe = inspectorStore.useStore.subscribe(sync);
  const offMode = deps.onModeChange(sync);
  sync();
  return () => {
    unsubscribe();
    offMode();
    offClick();
    setWatch(false);
  };
}
