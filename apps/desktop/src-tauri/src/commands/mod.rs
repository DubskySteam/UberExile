//! Thin `#[tauri::command]` wrappers, one file per area. Logic belongs in `services/`.
//! Every command: `#[tauri::command] #[specta::specta]`, returns `AppResult<T>` if it can fail,
//! and is registered in `ipc.rs`.

pub mod app;
pub mod game;
pub mod log;
