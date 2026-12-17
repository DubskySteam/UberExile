use serde::Serialize;
use specta::Type;
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

use crate::error::{AppError, AppResult};
use crate::services::diagnostics::{self, WebviewLogLevel};
use crate::services::{crash_reports, diagnostics_info};

/// How many recent errors a bug report carries at most.
const REPORT_ERRORS: usize = 10;

/// Writes a webview error or warning to the app log, tagged with the calling window. The text
/// must already be scrubbed of game text (character names); Rust removes user paths. Long
/// messages are cut.
#[tauri::command]
#[specta::specta]
pub fn diagnostics_log(window: tauri::Window, level: WebviewLogLevel, message: String) {
    diagnostics::log_webview(window.label(), level, &message);
}

/// What a bug report needs from this machine. Errors are read from the app log, so their user
/// paths are already removed; the webview still scrubs game text before using them.
#[derive(Debug, Clone, Serialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsSnapshot {
    /// e.g. "Windows 11 24H2 (build 26200.7462)".
    pub os: String,
    /// The last error entries in the app log, oldest first.
    pub recent_errors: Vec<String>,
}

#[tauri::command]
#[specta::specta]
pub fn diagnostics_snapshot(app: AppHandle) -> AppResult<DiagnosticsSnapshot> {
    let dir = app.path().app_log_dir()?;
    Ok(DiagnosticsSnapshot {
        os: diagnostics_info::windows_version(),
        recent_errors: diagnostics_info::recent_errors(&dir, REPORT_ERRORS),
    })
}

/// Opens the folder with the app log in Explorer.
#[tauri::command]
#[specta::specta]
pub fn diagnostics_open_log_folder(app: AppHandle) -> AppResult<()> {
    let dir = app.path().app_log_dir()?;
    std::fs::create_dir_all(&dir)?;
    app.opener()
        .open_path(dir.to_string_lossy(), None::<&str>)
        .map_err(|e| AppError::Io(e.to_string()))
}

/// Turns crash reports on or off right away (Settings → Help). Returns whether they are on: a
/// build without a crash-report address keeps them off.
#[tauri::command]
#[specta::specta]
pub async fn diagnostics_set_crash_reports(app: AppHandle, enabled: bool) -> AppResult<bool> {
    let release = diagnostics::release_name(&app);
    // Turning off waits up to a second for reports still being sent: not on the main thread.
    tauri::async_runtime::spawn_blocking(move || {
        crash_reports::set_enabled(enabled, crate::project::SENTRY_DSN, &release)
    })
    .await
    .map_err(|e| AppError::Busy(e.to_string()))
}
