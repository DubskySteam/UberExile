use tauri::{AppHandle, State};

use crate::error::{AppError, AppResult};
use crate::events::GameWindow;
use crate::services::game_process;
use crate::services::game_window::GameWindowTracker;
use crate::services::input::{self, GameInput};
use crate::types::GameId;

/// Current game window snapshot (same shape as the `GameWindow` event).
#[tauri::command]
#[specta::specta]
pub fn game_window_state(tracker: State<'_, GameWindowTracker>) -> GameWindow {
    tracker.current()
}

/// Sends ONE single-line chat command to the game. Call only from a user
/// keypress/click. Errors: `InvalidInput`, `Busy` (a send is still running), `GameUnavailable`,
/// `GameElevated`.
#[tauri::command]
#[specta::specta]
pub async fn game_send_chat(
    app: AppHandle,
    input: State<'_, GameInput>,
    text: String,
) -> AppResult<()> {
    input::validate_chat_text(&text)?;
    let guard = input.try_begin()?;
    let fake_exe = input.fake_exe();
    tauri::async_runtime::spawn_blocking(move || {
        input::send_chat(&app, &text, fake_exe.as_deref(), guard)
    })
    .await
    .map_err(|e| AppError::Tauri(format!("chat send task failed: {e}")))?
}

/// Copies the hovered item's text: ONE Ctrl+C (`advanced`: Ctrl+Alt+C) per
/// call, only while the game is focused. Call only from a user hotkey. Returns `None` if the
/// clipboard did not change within 300 ms (nothing hovered). Restores the old clipboard text if
/// `restoreClipboard`. Errors: `Busy`, `GameUnavailable` (also: not focused), `GameElevated`.
#[tauri::command]
#[specta::specta]
pub async fn game_copy_item(
    app: AppHandle,
    input: State<'_, GameInput>,
    advanced: bool,
    restore_clipboard: bool,
) -> AppResult<Option<String>> {
    let guard = input.try_begin()?;
    let fake_exe = input.fake_exe();
    tauri::async_runtime::spawn_blocking(move || {
        input::copy_item(
            &app,
            advanced,
            restore_clipboard,
            fake_exe.as_deref(),
            guard,
        )
    })
    .await
    .map_err(|e| AppError::Tauri(format!("copy item task failed: {e}")))?
}

/// Clipboard sequence number (cheap; no clipboard read). TS polls it while the game is focused and
/// reads the text only when it changed. Sends no input.
#[tauri::command]
#[specta::specta]
pub fn clipboard_sequence() -> u32 {
    input::clipboard_sequence()
}

/// Starts the game. Call only from a user click; one launch per call. Uses `exeHint`
/// (the last exe the tracker saw) if it still is `game`'s exe, else the exe in the install folder
/// holding `logPath` (`<install>/logs/Client.txt`). Returns the launched exe path. Errors:
/// `InvalidInput` (already running), `GameUnavailable` (no exe found), `GameElevated`, `Io`.
#[tauri::command]
#[specta::specta]
pub async fn game_launch(
    game: GameId,
    exe_hint: Option<String>,
    log_path: Option<String>,
) -> AppResult<String> {
    tauri::async_runtime::spawn_blocking(move || {
        game_process::launch(game, exe_hint.as_deref(), log_path.as_deref())
    })
    .await
    .map_err(|e| AppError::Tauri(format!("game launch task failed: {e}")))?
}

/// Terminates the running game process. Call only from a confirmed user click.
/// Errors: `GameUnavailable` (not running), `GameElevated` (access denied), `Io`.
#[tauri::command]
#[specta::specta]
pub async fn game_kill() -> AppResult<()> {
    tauri::async_runtime::spawn_blocking(game_process::kill)
        .await
        .map_err(|e| AppError::Tauri(format!("game kill task failed: {e}")))?
}
