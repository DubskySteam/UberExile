use serde::Serialize;
use specta::Type;

#[derive(Debug, Clone, Serialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub version: String,
    /// True for `pnpm dev` builds (enables the Dev panel).
    pub debug: bool,
}

/// A window finished starting: the main window after its boot services (`failed`: the ids of
/// those that failed), the overlay after its first render. Only a smoke run acts on it.
#[tauri::command]
#[specta::specta]
pub fn app_ready(window: tauri::Window, failed: Vec<String>) {
    crate::services::smoke::window_ready(window.label(), &failed);
}

#[tauri::command]
#[specta::specta]
pub fn app_info() -> AppInfo {
    AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        debug: cfg!(debug_assertions),
    }
}
