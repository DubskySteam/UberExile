//! How much disk the app's own folders use (Settings → Data). Read-only, and only the folders
//! this module names: the webview never passes a path.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, Manager, Runtime};

use crate::error::AppResult;
use crate::services::export_image;

/// The app's folders, by what they hold.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub enum StorageLocation {
    /// Settings and the data files (`%APPDATA%\<identifier>`).
    AppData,
    /// The app log and its rotated copies.
    Logs,
    /// WebView2's own folder: cache, local storage (`%LOCALAPPDATA%\<identifier>\EBWebView`).
    WebView,
    /// Saved export images (`<Pictures>\UberExile`).
    Exports,
}

/// One file of `AppData`, or a whole other folder (`name` empty).
#[derive(Debug, Clone, PartialEq, Serialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct StorageEntry {
    pub location: StorageLocation,
    /// File name inside `AppData` (`trade-history.json`); empty for a whole folder.
    pub name: String,
    /// f64: TS has no u64, and a folder never gets near 2^53 bytes.
    pub bytes: f64,
    pub files: u32,
}

#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub struct Usage {
    pub bytes: u64,
    pub files: u32,
}

/// Total size and file count under `dir`, subfolders included. A missing folder is zero; files
/// that can't be read (locked, no access) are skipped. Symlinks are not followed.
pub fn folder_usage(dir: &Path) -> Usage {
    let mut usage = Usage::default();
    let mut stack = vec![dir.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if kind.is_dir() {
                stack.push(entry.path());
            } else if kind.is_file()
                && let Ok(meta) = entry.metadata()
            {
                usage.bytes += meta.len();
                usage.files += 1;
            }
        }
    }
    usage
}

/// Each file directly in `dir`, by name (sorted); a missing folder gives none.
pub fn files_in(dir: &Path) -> Vec<(String, u64)> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut out: Vec<(String, u64)> = entries
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
        .filter_map(|e| Some((e.file_name().into_string().ok()?, e.metadata().ok()?.len())))
        .collect();
    out.sort();
    out
}

pub fn location_dir<R: Runtime>(
    app: &AppHandle<R>,
    location: StorageLocation,
) -> AppResult<PathBuf> {
    Ok(match location {
        StorageLocation::AppData => app.path().app_data_dir()?,
        StorageLocation::Logs => app.path().app_log_dir()?,
        // Tauri's default WebView2 user data folder on Windows.
        StorageLocation::WebView => app.path().app_local_data_dir()?.join("EBWebView"),
        StorageLocation::Exports => export_image::export_dir(app)?,
    })
}

/// Every data file of `AppData`, then the log, webview and export folders as one entry each.
pub fn storage_usage<R: Runtime>(app: &AppHandle<R>) -> AppResult<Vec<StorageEntry>> {
    let mut out: Vec<StorageEntry> = files_in(&location_dir(app, StorageLocation::AppData)?)
        .into_iter()
        .map(|(name, bytes)| StorageEntry {
            location: StorageLocation::AppData,
            name,
            bytes: bytes as f64,
            files: 1,
        })
        .collect();
    for location in [
        StorageLocation::Logs,
        StorageLocation::WebView,
        StorageLocation::Exports,
    ] {
        let usage = folder_usage(&location_dir(app, location)?);
        out.push(StorageEntry {
            location,
            name: String::new(),
            bytes: usage.bytes as f64,
            files: usage.files,
        });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("uberexile-usage-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn counts_files_in_subfolders() {
        let dir = temp("tree");
        fs::write(dir.join("a.json"), [0u8; 10]).unwrap();
        fs::create_dir_all(dir.join("cache/deep")).unwrap();
        fs::write(dir.join("cache/b.bin"), [0u8; 100]).unwrap();
        fs::write(dir.join("cache/deep/c.bin"), [0u8; 1000]).unwrap();
        assert_eq!(
            folder_usage(&dir),
            Usage {
                bytes: 1110,
                files: 3
            }
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_missing_folder_is_empty() {
        let dir = std::env::temp_dir().join("uberexile-usage-never-created");
        assert_eq!(folder_usage(&dir), Usage::default());
        assert!(files_in(&dir).is_empty());
    }

    #[test]
    fn lists_only_top_level_files_sorted() {
        let dir = temp("files");
        fs::write(dir.join("settings.json"), "{}").unwrap();
        fs::write(dir.join("map-history.json"), "{ }").unwrap();
        fs::create_dir_all(dir.join("sub")).unwrap();
        fs::write(dir.join("sub/ignored.json"), "x").unwrap();
        assert_eq!(
            files_in(&dir),
            vec![
                ("map-history.json".to_string(), 3),
                ("settings.json".to_string(), 2)
            ]
        );
        let _ = fs::remove_dir_all(&dir);
    }
}
