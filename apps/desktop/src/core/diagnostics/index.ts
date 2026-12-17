// Overlay-safe. Every window calls `startErrorForwarding` first thing, so errors reach the app log.
import { commands } from '@/core/ipc';
import { forwardErrors } from './forward';

export { describe, type ForwardDeps, type ForwardLevel, forwardErrors } from './forward';

/** Forwards this window's errors and console warnings to the app log. Returns a disposer. */
export function startErrorForwarding(names?: () => readonly string[]): () => void {
  return forwardErrors({
    send: (level, message) => commands.diagnosticsLog(level, message),
    target: window,
    console,
    names,
  });
}
