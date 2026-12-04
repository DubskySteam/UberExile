use tauri::AppHandle;

use crate::error::{AppError, AppResult};
use crate::services::overlay::{self, HitRegion};

/// User toggle. Even when enabled, the overlay only shows while the game (or overlay) is focused.
#[tauri::command]
#[specta::specta]
pub fn overlay_set_enabled(app: AppHandle, enabled: bool) -> AppResult<()> {
    overlay::set_enabled(&app, enabled)
}

/// Flips the user toggle and returns the new value.
#[tauri::command]
#[specta::specta]
pub fn overlay_toggle(app: AppHandle) -> AppResult<bool> {
    overlay::toggle(&app)
}

/// Widget rects (physical px, relative to the overlay). The mouse is captured only inside them.
#[tauri::command]
#[specta::specta]
pub fn overlay_set_hit_regions(app: AppHandle, regions: Vec<HitRegion>) -> AppResult<()> {
    overlay::set_hit_regions(&app, regions)
}

/// Starts or stops watching left clicks; a click outside every widget arrives as
/// `OverlayClickOutside`. Passive: clicks still reach the game. Turn it off when not needed.
#[tauri::command]
#[specta::specta]
pub async fn overlay_watch_clicks(app: AppHandle, on: bool) -> AppResult<()> {
    // Starting waits for the hook thread and stopping joins it: keep both off the main thread.
    tauri::async_runtime::spawn_blocking(move || overlay::watch_clicks(&app, on))
        .await
        .map_err(|e| AppError::Tauri(format!("click watch task failed: {e}")))?
}
