import { scrubPersonal } from '@uberexile/domain/diagnostics';

/** `crash`: an uncaught error or a broken page, widget or window (what crash reports carry). */
export type ForwardLevel = 'warn' | 'error' | 'crash';

export interface ForwardDeps {
  /** Writes one line to the app log (the Rust side adds the window name). */
  send(level: ForwardLevel, message: string): Promise<unknown>;
  /** Where `error` and `unhandledrejection` fire: the window. */
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  /** The console whose `error` and `warn` get forwarded too. */
  console: Pick<Console, 'error' | 'warn'>;
  /** Names the player set, removed from every message. */
  names?: () => readonly string[];
  now?: () => number;
}

/** At most this many lines per minute, so an error in a render loop can't flood the log. */
export const MAX_PER_MINUTE = 60;
/** Longest line sent; longer ones (a big object, a long component stack) are cut first. */
export const MAX_LENGTH = 4_000;

export interface ErrorForwarder {
  /** Logs a crash caught elsewhere (an error boundary): printed, then sent as `crash`. */
  crash(message: string): void;
  /** Puts the console and listeners back. */
  stop(): void;
}

/**
 * Sends uncaught errors and unhandled promise rejections (as crashes), `console.error` /
 * `console.warn` and content security policy blocks to the app log, with personal data removed.
 */
export function forwardErrors(deps: ForwardDeps): ErrorForwarder {
  const now = deps.now ?? Date.now;
  let windowStart = now();
  let sentInWindow = 0;
  let sending = false;

  const forward = (level: ForwardLevel, text: string) => {
    // A failing send must not log about itself through the patched console.
    if (sending) return;
    const t = now();
    if (t - windowStart >= 60_000) {
      windowStart = t;
      sentInWindow = 0;
    }
    if (sentInWindow >= MAX_PER_MINUTE) return;
    sentInWindow += 1;
    sending = true;
    try {
      const cut = text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}… (cut)` : text;
      const message = scrubPersonal(cut, { names: deps.names?.() ?? [] });
      deps.send(level, message).catch(() => {});
    } catch {
      // Logging must never break the page.
    } finally {
      sending = false;
    }
  };

  const onError = (event: Event) => {
    const e = event as ErrorEvent;
    const where = e.filename ? ` (${e.filename}:${e.lineno}:${e.colno})` : '';
    forward('crash', `uncaught: ${describe(e.error ?? e.message)}${where}`);
  };
  const onRejection = (event: Event) => {
    forward('crash', `unhandled rejection: ${describe((event as PromiseRejectionEvent).reason)}`);
  };
  // The browser only prints these to the devtools console, so a blocked image or request in the
  // installed app would otherwise leave no trace.
  const onBlocked = (event: Event) => {
    const e = event as SecurityPolicyViolationEvent;
    forward(
      'error',
      `blocked by the content security policy (${e.effectiveDirective}): ${e.blockedURI}`,
    );
  };
  deps.target.addEventListener('error', onError);
  deps.target.addEventListener('unhandledrejection', onRejection);
  deps.target.addEventListener('securitypolicyviolation', onBlocked);

  const { error, warn } = deps.console;
  deps.console.error = (...args: unknown[]) => {
    error.apply(deps.console, args);
    forward('error', args.map(describe).join(' '));
  };
  deps.console.warn = (...args: unknown[]) => {
    warn.apply(deps.console, args);
    forward('warn', args.map(describe).join(' '));
  };

  return {
    crash(message) {
      error.call(deps.console, message);
      forward('crash', message);
    },
    stop() {
      deps.target.removeEventListener('error', onError);
      deps.target.removeEventListener('unhandledrejection', onRejection);
      deps.target.removeEventListener('securitypolicyviolation', onBlocked);
      deps.console.error = error;
      deps.console.warn = warn;
    },
  };
}

/** One readable line (or a stack) for anything that can be thrown or logged. */
export function describe(value: unknown): string {
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`;
  if (typeof value === 'string') return value;
  if (value === undefined) return 'undefined';
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
