use tauri::AppHandle;

use crate::error::AppResult;
use crate::services::aspect_lock;

/// Keeps the main window 16:9 (corner-only resize) or lets it resize freely. Turning it on
/// reshapes the window to the largest 16:9 inside its current size.
#[tauri::command]
#[specta::specta]
pub fn window_set_aspect_lock(app: AppHandle, enabled: bool) -> AppResult<()> {
    aspect_lock::set_locked(&app, enabled)
}
