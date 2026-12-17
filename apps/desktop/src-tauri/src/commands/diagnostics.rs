use crate::services::diagnostics::{self, WebviewLogLevel};

/// Writes a webview error or warning to the app log, tagged with the calling window. The text
/// must already be scrubbed of game text (character names); Rust removes user paths. Long
/// messages are cut.
#[tauri::command]
#[specta::specta]
pub fn diagnostics_log(window: tauri::Window, level: WebviewLogLevel, message: String) {
    diagnostics::log_webview(window.label(), level, &message);
}
