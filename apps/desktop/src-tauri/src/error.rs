use serde::Serialize;

/// Error type for every command. Serialized as `{ kind, message }`; commands reject with it in TS.
#[derive(Debug, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "message")]
pub enum AppError {
    #[error("I/O error: {0}")]
    Io(String),
    #[error("Tauri error: {0}")]
    Tauri(String),
    #[expect(dead_code, reason = "used by the overlay host, which is ported next")]
    #[error("window not found: {0}")]
    WindowNotFound(String),
    #[error("invalid input: {0}")]
    InvalidInput(String),
    /// Another game input (chat command, item copy) is still running. Not queued: one input per user action.
    #[error("busy: {0}")]
    Busy(String),
    /// The game is not running or could not be focused.
    #[error("game unavailable: {0}")]
    GameUnavailable(String),
    /// The game runs elevated and we don't, so Windows (UIPI) would drop our input.
    #[error("game runs as administrator: {0}")]
    GameElevated(String),
}

pub type AppResult<T> = Result<T, AppError>;

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        Self::Io(e.to_string())
    }
}

impl From<tauri::Error> for AppError {
    fn from(e: tauri::Error) -> Self {
        Self::Tauri(e.to_string())
    }
}
