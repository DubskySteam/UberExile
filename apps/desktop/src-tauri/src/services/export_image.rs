//! Saves export images (PNG bytes made in the webview) into `<Pictures>\UberExile`, and shows a
//! saved one in Explorer. File names come from the webview but are checked here: only a short
//! slug, never a path.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager, Runtime};

use crate::error::{AppError, AppResult};

/// Folder under the user's Pictures folder.
pub const EXPORT_FOLDER: &str = "UberExile";
const PNG_SIGNATURE: &[u8] = b"\x89PNG\r\n\x1a\n";
const MAX_STEM: usize = 80;
/// Well above a 1080×1350 PNG; stops a runaway payload from filling the disk.
const MAX_BYTES: usize = 32 * 1024 * 1024;

/// `<Pictures>\UberExile`, or `<home>\Pictures\UberExile` when Windows can't say where Pictures is.
pub fn export_dir<R: Runtime>(app: &AppHandle<R>) -> AppResult<PathBuf> {
    let pictures = match app.path().picture_dir() {
        Ok(dir) => dir,
        Err(_) => app.path().home_dir()?.join("Pictures"),
    };
    Ok(pictures.join(EXPORT_FOLDER))
}

/// A file stem of lower-case letters, digits and dashes, e.g. `trade-history-2026-12-18-1650`.
pub fn valid_stem(stem: &str) -> bool {
    !stem.is_empty()
        && stem.len() <= MAX_STEM
        && !stem.starts_with('-')
        && stem
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

/// `<stem>.png`, or `<stem>-2.png`, `<stem>-3.png`, ... when taken.
fn free_path(dir: &Path, stem: &str) -> PathBuf {
    let first = dir.join(format!("{stem}.png"));
    if !first.exists() {
        return first;
    }
    (2..)
        .map(|n| dir.join(format!("{stem}-{n}.png")))
        .find(|p| !p.exists())
        .unwrap_or(first)
}

/// Writes `png` as a new file in `dir` (created if missing) and returns its path.
pub fn save_png(dir: &Path, stem: &str, png: &[u8]) -> AppResult<PathBuf> {
    if !valid_stem(stem) {
        return Err(AppError::InvalidInput(format!("bad file name: {stem:?}")));
    }
    if !png.starts_with(PNG_SIGNATURE) || png.len() > MAX_BYTES {
        return Err(AppError::InvalidInput("not a PNG image".into()));
    }
    let write = || -> std::io::Result<PathBuf> {
        std::fs::create_dir_all(dir)?;
        let path = free_path(dir, stem);
        std::fs::write(&path, png)?;
        Ok(path)
    };
    write().map_err(|e| match e.kind() {
        // Windows Security's Controlled Folder Access blocks unknown apps from writing there.
        std::io::ErrorKind::PermissionDenied => AppError::Io(format!(
            "Windows refused to write to {}. If Controlled Folder Access is on, allow UberExile \
             in Windows Security → Ransomware protection.",
            dir.display()
        )),
        _ => AppError::Io(e.to_string()),
    })
}

/// True when `path` is a file directly inside `dir` (the only files Explorer is asked to show).
pub fn is_export_file(dir: &Path, path: &Path) -> bool {
    path.parent() == Some(dir) && path.extension().is_some_and(|e| e == "png") && path.is_file()
}

#[cfg(test)]
mod tests {
    use super::*;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\nrest";

    #[test]
    fn stems() {
        assert!(valid_stem("trade-history-2026-12-18-1650"));
        for bad in [
            "",
            "-x",
            "a/b",
            "..",
            "Trade",
            "a.png",
            "a b",
            &"x".repeat(81),
        ] {
            assert!(!valid_stem(bad), "{bad:?}");
        }
    }

    #[test]
    fn saves_new_files_without_overwriting() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path().join("UberExile");
        let a = save_png(&dir, "maps", PNG).unwrap();
        let b = save_png(&dir, "maps", PNG).unwrap();
        assert_eq!(a, dir.join("maps.png"));
        assert_eq!(b, dir.join("maps-2.png"));
        assert_eq!(std::fs::read(&b).unwrap(), PNG);
        assert!(is_export_file(&dir, &a));
        assert!(!is_export_file(tmp.path(), &a));
        assert!(!is_export_file(&dir, &dir.join("missing.png")));
    }

    #[test]
    fn refuses_bad_input() {
        let tmp = tempfile::tempdir().unwrap();
        assert!(matches!(
            save_png(tmp.path(), "../x", PNG),
            Err(AppError::InvalidInput(_))
        ));
        assert!(matches!(
            save_png(tmp.path(), "x", b"GIF89a"),
            Err(AppError::InvalidInput(_))
        ));
    }
}
