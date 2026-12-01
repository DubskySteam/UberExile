// Overlay-safe: the play session synced from the main window. Widgets mirror it with
// `useSynced<SessionState>(SESSION_STORE)`; the logic lives in @uberexile/domain/session.

/** Synced store holding the current play session (`SessionState` from the domain). */
export const SESSION_STORE = 'core.session';

/** Log events the session reducer reads. */
export const SESSION_EVENTS = [
  'area.generated',
  'area.entered',
  'character.level-up',
  'character.died',
] as const;
