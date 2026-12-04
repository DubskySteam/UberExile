// What a feature declares to make actions bindable in the hotkey editor.

export interface HotkeyActionDefinition {
  /** Unique within the feature; global id is `<featureId>.<id>`. */
  id: string;
  title: string;
  /** Tauri accelerator, e.g. `CommandOrControl+D`. Users can rebind. */
  defaultBinding?: string;
  /**
   * True if the action sends a chat command / input to the game.
   * ToS: such an action must send AT MOST ONE command per press.
   */
  sendsGameInput: boolean;
  run(): void | Promise<void>;
  /** The key was let go (always after `run`; also while `run` is still busy). Never sends input. */
  onRelease?(): void;
}

export interface DynamicHotkeyActions {
  get(): readonly HotkeyActionDefinition[];
  /** Calls `listener` whenever `get()` may return something new. Returns a disposer. */
  subscribe(listener: () => void): () => void;
}
