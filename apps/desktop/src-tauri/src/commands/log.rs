use std::path::PathBuf;

use tauri::{AppHandle, State};

use crate::error::{AppError, AppResult};
use crate::events::LogTailState;
use crate::services::log_path;
use crate::services::log_tail::LogTail;
use crate::types::GameId;

/// Starts tailing Client.txt at `path` (from the end; only new lines are emitted as `LogLines`).
/// Replaces any running tail.
#[tauri::command]
#[specta::specta]
pub fn log_tail_start(app: AppHandle, tail: State<'_, LogTail>, path: String) -> AppResult<()> {
    if path.trim().is_empty() {
        return Err(AppError::InvalidInput("log path is empty".into()));
    }
    tail.start(app, PathBuf::from(path))
}

#[tauri::command]
#[specta::specta]
pub fn log_tail_stop(app: AppHandle, tail: State<'_, LogTail>) {
    tail.stop(&app);
}

#[tauri::command]
#[specta::specta]
/// Current tail state (same shape as the `LogTailState` event).
pub fn log_tail_status(tail: State<'_, LogTail>) -> LogTailState {
    tail.status()
}

/// Best-guess Client.txt for `game`: `<exe dir>/logs/Client.txt` first (pass the running game's
/// exe path if known), then Steam/standalone defaults. `None` if none exists.
#[tauri::command]
#[specta::specta]
pub fn log_detect_path(exe_path: Option<String>, game: GameId) -> Option<String> {
    log_path::detect(exe_path.as_deref(), game)
}
