// Cross-window sync contract. Main owns state; the overlay mirrors it read-only.

/** One end of a window-to-window channel. Tauri events in the app, a fake in tests. */
export interface SyncTransport {
  /** Send an event to the other window. Payload must be JSON-safe. */
  send(event: string, payload: unknown): void;
  /** Listen to events sent to this window. Resolves once the listener is active. */
  listen(event: string, handler: (payload: unknown) => void): Promise<() => void>;
}

/** Store names: letters, digits, `_`, `-`, `.` (e.g. `core.overlay-layout`). */
export const STORE_NAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
/** Tauri accepts only alphanumerics, `-`, `/`, `:`, `_` in event names. */
export const TAURI_EVENT_PATTERN = /^[A-Za-z0-9/:_-]+$/;

/**
 * main → overlay: full state of one store. `.` → `/` keeps the name Tauri-safe;
 * injective because store names can't contain `/`.
 */
export const snapshotEvent = (name: string) => `sync:${name.replaceAll('.', '/')}`;
/** overlay → main: `{ name }`, answered with a snapshot. */
export const REQUEST_EVENT = 'sync-request';
/** overlay → main: `{ name, action, payload }`, applied by the store's reducer. */
export const ACTION_EVENT = 'sync-action';

export interface SnapshotMessage {
  state: unknown;
}
export interface RequestMessage {
  name: string;
}
export interface ActionMessage {
  name: string;
  action: string;
  payload?: unknown;
}

// biome-ignore lint/suspicious/noExplicitAny: reducer payloads are typed per store via inference
type AnyPayload = any;
/** Reducers are pure: (state, payload) → next state. */
export type Reducers<S> = Record<string, (state: S, payload: AnyPayload) => S>;

/** Payload arguments of a reducer: `[]` for `(s) => S`, `[p]` for `(s, p) => S`. */
export type ActionArgs<F> = F extends (state: never, ...rest: infer A) => unknown ? A : never;
