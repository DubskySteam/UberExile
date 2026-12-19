use std::path::PathBuf;

use tauri::AppHandle;

use crate::error::{AppError, AppResult};
use crate::services::export_image;

/// Saves an export image (PNG bytes) as `<Pictures>\UberExile\<name>.png`, adding `-2`, `-3`, ...
/// when the name is taken. `name` is a slug of lower-case letters, digits and dashes. Returns
/// the full path of the new file.
#[tauri::command]
#[specta::specta]
pub fn export_save_image(app: AppHandle, name: String, png: Vec<u8>) -> AppResult<String> {
    let dir = export_image::export_dir(&app)?;
    let path = export_image::save_png(&dir, &name, &png)?;
    Ok(path.to_string_lossy().into_owned())
}

/// Shows a saved export image selected in Explorer. Only files in the export folder.
#[tauri::command]
#[specta::specta]
pub fn export_reveal_image(app: AppHandle, path: String) -> AppResult<()> {
    let dir = export_image::export_dir(&app)?;
    let path = PathBuf::from(path);
    if !export_image::is_export_file(&dir, &path) {
        return Err(AppError::InvalidInput("not a saved export image".into()));
    }
    tauri_plugin_opener::reveal_item_in_dir(&path).map_err(|e| AppError::Io(e.to_string()))
}
