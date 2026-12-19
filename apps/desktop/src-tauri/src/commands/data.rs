use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

use crate::error::{AppError, AppResult};
use crate::services::storage_usage::{self, StorageEntry, StorageLocation};

/// Size of every data file and of the log, webview and export folders (Settings → Data).
#[tauri::command]
#[specta::specta]
pub fn data_storage_usage(app: AppHandle) -> AppResult<Vec<StorageEntry>> {
    storage_usage::storage_usage(&app)
}

/// Opens one of the app's folders in Explorer, creating it if it doesn't exist yet.
#[tauri::command]
#[specta::specta]
pub fn data_open_folder(app: AppHandle, location: StorageLocation) -> AppResult<()> {
    let dir = storage_usage::location_dir(&app, location)?;
    std::fs::create_dir_all(&dir)?;
    app.opener()
        .open_path(dir.to_string_lossy(), None::<&str>)
        .map_err(|e| AppError::Io(e.to_string()))
}
