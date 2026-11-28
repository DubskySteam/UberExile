// The ONLY entry point for Rust IPC. Import `commands` / `events` from '@/core/ipc'.
// bindings.ts is generated (`pnpm gen:bindings`) — don't edit or read it; rely on the types.
// Commands reject with an AppError `{ kind, message }` on failure.
export * from './bindings';

/** Formats an unknown rejection (usually an AppError) for display. */
export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e)
    return String((e as { message: unknown }).message);
  return String(e);
}
