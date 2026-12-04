use tauri::AppHandle;

use crate::error::AppResult;
use crate::services::hotkeys;

/// Replaces all global hotkeys. They are registered only while the game or overlay is in front;
/// presses arrive as `HotkeyPressed`, releases as `HotkeyReleased`. Returns the accelerators that could not be parsed.
#[tauri::command]
#[specta::specta]
pub fn hotkeys_set_bindings(app: AppHandle, accelerators: Vec<String>) -> AppResult<Vec<String>> {
    hotkeys::set_bindings(&app, accelerators)
}
