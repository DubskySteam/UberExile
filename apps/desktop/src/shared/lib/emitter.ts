/** Minimal typed in-process event emitter (main window). Cross-window events go through Tauri. */
export function createEmitter<M extends Record<string, unknown>>() {
  const handlers = new Map<keyof M, Set<(payload: never) => void>>();
  return {
    on<K extends keyof M>(type: K, handler: (payload: M[K]) => void): () => void {
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      set.add(handler as (payload: never) => void);
      return () => set.delete(handler as (payload: never) => void);
    },
    emit<K extends keyof M>(type: K, payload: M[K]): void {
      for (const h of handlers.get(type) ?? []) {
        try {
          (h as (p: M[K]) => void)(payload);
        } catch (e) {
          console.error(`event handler for ${String(type)} failed`, e);
        }
      }
    },
  };
}
