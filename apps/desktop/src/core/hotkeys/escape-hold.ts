// "Esc closes this popup" for overlay popups. Esc is held (globally registered) only while the
// popup is open AND the game is focused, so Esc keeps working in other apps. Sends no game input.
import { useGameWindow } from '@/core/game';
import { holdKey } from './hold-key';

export interface EscapeHoldDeps {
  holdEscape(onPress: () => void): Promise<() => void>;
  gameFocused(): boolean;
  onGameFocusChange(listener: () => void): () => void;
}

export const DEFAULT_ESCAPE_DEPS: EscapeHoldDeps = {
  holdEscape: (onPress) => holdKey('Escape', onPress),
  gameFocused: () => useGameWindow.getState().state === 'focused',
  onGameFocusChange: (listener) =>
    useGameWindow.subscribe((s, prev) => {
      if (s.state !== prev.state) listener();
    }),
};

/**
 * Keeps Esc held while `isOpen()` and the game is focused; Esc calls `onEscape`.
 * `subscribe` must call its listener whenever `isOpen()` may have changed. Returns a disposer.
 */
export function holdEscapeWhileOpen(
  isOpen: () => boolean,
  subscribe: (listener: () => void) => () => void,
  onEscape: () => void,
  deps: EscapeHoldDeps = DEFAULT_ESCAPE_DEPS,
): () => void {
  // Hold/release calls are chained so a release never overtakes the next hold.
  let chain: Promise<unknown> = Promise.resolve();
  let release: (() => void) | null = null;
  let held = false;
  const sync = () => {
    const want = isOpen() && deps.gameFocused();
    if (want === held) return;
    held = want;
    chain = chain.then(async () => {
      if (want) release = await deps.holdEscape(onEscape);
      else {
        release?.();
        release = null;
      }
    });
  };
  const offFocus = deps.onGameFocusChange(sync);
  const offOpen = subscribe(sync);
  sync();
  return () => {
    offOpen();
    offFocus();
    held = false;
    chain = chain.then(() => {
      release?.();
      release = null;
    });
  };
}
