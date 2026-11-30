// Main window only. Everything that sends input to the game or reads the clipboard is here, so
// the one-action-per-keypress rule has a single place to check.

export { readClipboard, writeClipboard } from './clipboard';
export { CLIPBOARD_POLL_MS, type ClipboardWatchDeps, watchClipboard } from './clipboard-watch';
export {
  copyHoveredItem,
  type GameInputErrorKind,
  isGameInputError,
  sendChat,
} from './game-input';
