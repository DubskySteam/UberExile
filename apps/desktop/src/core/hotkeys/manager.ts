// Runs hotkey actions. Rust (services/hotkeys.rs) owns registration: keys are registered only
// while the game or overlay is in front, and presses are re-checked against the live
// foreground window there. TS can't gate this itself, because a hidden main webview receives
// focus events late. The backend is injected (Tauri IPC in the app, a fake in tests).
import type { ResolvedBinding } from './resolve';

export interface HotkeyBackend {
  /** Replaces all registered accelerators; resolves to the ones Rust could not parse. */
  setAccelerators(accelerators: string[]): Promise<string[]>;
  /** Subscribes to presses (accelerator exactly as passed in). Returns a disposer. */
  onPressed(handler: (accelerator: string) => void): () => void;
  /** Subscribes to releases of the main key (accelerator as passed in). Returns a disposer. */
  onReleased(handler: (accelerator: string) => void): () => void;
}

export interface HotkeyManagerOptions {
  onError?(message: string, error: unknown): void;
}

export interface HotkeyManager {
  setBindings(bindings: readonly ResolvedBinding[]): Promise<void>;
  dispose(): Promise<void>;
}

export function createHotkeyManager(
  backend: HotkeyBackend,
  { onError = defaultOnError }: HotkeyManagerOptions = {},
): HotkeyManager {
  let bindings = new Map<string, ResolvedBinding>();
  let disposed = false;
  const running = new Set<string>();

  const offPressed = backend.onPressed((accelerator) => {
    if (disposed) return;
    const b = bindings.get(accelerator);
    if (!b) return;
    const { action } = b;
    // ToS: a game-input action never overlaps its previous run.
    if (action.sendsGameInput && running.has(action.id)) return;
    running.add(action.id);
    void Promise.resolve()
      .then(() => action.run())
      .catch((e: unknown) => onError(`hotkey action ${action.id} failed`, e))
      .finally(() => running.delete(action.id));
  });

  const offReleased = backend.onReleased((accelerator) => {
    if (disposed) return;
    const action = bindings.get(accelerator)?.action;
    try {
      action?.onRelease?.();
    } catch (e) {
      onError(`hotkey release ${action?.id} failed`, e);
    }
  });

  const send = async (accelerators: string[]) => {
    try {
      const rejected = await backend.setAccelerators(accelerators);
      for (const acc of rejected) onError(`invalid hotkey "${acc}"`, null);
    } catch (e) {
      onError('could not set hotkeys', e);
    }
  };

  return {
    setBindings(next) {
      if (disposed) return Promise.resolve();
      bindings = new Map(next.map((b) => [b.accelerator, b]));
      return send([...bindings.keys()]);
    },
    async dispose() {
      disposed = true;
      offPressed();
      offReleased();
      bindings = new Map();
      await send([]);
    },
  };
}

function defaultOnError(message: string, error: unknown): void {
  console.error(message, error);
}
