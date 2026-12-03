// The ONLY entry point for Rust IPC. Import `commands` / `events` from '@/core/ipc'.
// bindings.ts is generated (`pnpm gen:bindings`) — don't edit or read it; rely on the types.
// Commands reject with an AppError `{ kind, message }` on failure.
export * from './bindings';

/**
 * Formats an unknown rejection for display: an Error, an AppError `{ kind, message }` from a
 * command, a plain string, or any other object (never "[object Object]").
 */
export function errorMessage(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object') {
    const { message, kind } = e as { message?: unknown; kind?: unknown };
    if (typeof message === 'string' && message) return message;
    if (typeof kind === 'string' && kind) return kind;
    try {
      const json = JSON.stringify(e);
      if (json && json !== '{}') return json;
    } catch {
      // Circular: fall through.
    }
    return 'Unknown error';
  }
  return String(e);
}
