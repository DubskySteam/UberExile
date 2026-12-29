// Marks the page while nobody can see the main window. In the tray or minimized, WebView2 still
// reports the page as visible and draws every frame of it, so endless animations pause on
// `data-window-hidden` instead (styles.css). Main window only.
import { getCurrentWindow } from '@tauri-apps/api/window';

/** The parts of the Tauri window this needs; injectable for tests. */
export interface HideableWindow {
  isVisible(): Promise<boolean>;
  isMinimized(): Promise<boolean>;
  onFocusChanged(changed: () => void): Promise<() => void>;
  onResized(changed: () => void): Promise<() => void>;
  listen(event: 'tauri://close-requested', changed: () => void): Promise<() => void>;
}

const markPage = (hidden: boolean) =>
  document.documentElement.toggleAttribute('data-window-hidden', hidden);

/** Call once at startup; the start doesn't wait for it. Returns a disposer. */
export function startWindowHiddenSync(
  mark: (hidden: boolean) => void = markPage,
  w: HideableWindow = getCurrentWindow(),
): () => void {
  let latest = 0;
  const sync = async () => {
    const asked = ++latest;
    try {
      const [visible, minimized] = await Promise.all([w.isVisible(), w.isMinimized()]);
      // Only a clear answer hides, and a newer question wins.
      if (asked === latest) mark(visible === false || minimized === true);
    } catch (e) {
      console.error('window hidden: check failed', e);
    }
  };
  const changed = () => void sync();
  // Hiding and showing have no event of their own: the focus moves, and closing (which hides
  // to the tray) is announced even when another window has the focus.
  const stops = [
    w.onFocusChanged(changed),
    w.onResized(changed),
    w.listen('tauri://close-requested', changed),
  ];
  for (const stop of stops)
    stop.catch((e: unknown) => console.error('window hidden: no window events', e));
  return () => {
    latest++;
    for (const stop of stops)
      stop.then(
        (off) => off(),
        () => {},
      );
  };
}
