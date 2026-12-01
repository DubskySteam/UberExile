// Overlay-safe: the stash cell highlight state and pure helpers shared by both windows.
// The synced store that learns quad tabs into settings is main-window only, in
// `@/core/stash-highlight/main`.
export {
  isStaleHighlight,
  rememberQuadTab,
  STASH_HIGHLIGHT_STORE,
  type StashHighlightState,
  type StashTarget,
  stashHighlightReducers,
  stashTargetOf,
  stashToggleFor,
} from './stash';
