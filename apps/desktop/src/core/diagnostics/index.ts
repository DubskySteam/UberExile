// Overlay-safe. Every window calls `startErrorForwarding` first thing, so errors reach the app log.
import { commands } from '@/core/ipc';
import { describe, type ErrorForwarder, forwardErrors } from './forward';

export {
  describe,
  type ErrorForwarder,
  type ForwardDeps,
  type ForwardLevel,
  forwardErrors,
} from './forward';

let active: ErrorForwarder | null = null;

/** Forwards this window's errors and console warnings to the app log. Returns a disposer. */
export function startErrorForwarding(names?: () => readonly string[]): () => void {
  const forwarder = forwardErrors({
    send: (level, message) => commands.diagnosticsLog(level, message),
    target: window,
    console,
    names,
  });
  active = forwarder;
  return () => {
    forwarder.stop();
    if (active === forwarder) active = null;
  };
}

/**
 * Logs a crash an error boundary caught (`what` = "page \"x\"", "overlay widget \"y\"", …), with
 * the error and React's component stack. With crash reports on, this becomes a report.
 */
export function reportCrash(what: string, error: unknown, componentStack = ''): void {
  const message = `${what} crashed: ${describe(error)}${componentStack}`;
  if (active) active.crash(message);
  else console.error(message);
}
