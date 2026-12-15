//! Game input: sends ONE chat line per call by pasting it into the game's chat.
//! Callers must come from a user keypress/click; overlapping calls are rejected, not
//! queued. Win32 parts (find/focus/SendInput, elevation check) live in `win32.rs`.

mod copy;
#[cfg(windows)]
mod win32;

pub use copy::copy_item;

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(windows)]
use std::time::Duration;

use tauri::AppHandle;
#[cfg(windows)]
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::error::{AppError, AppResult};
use crate::services::game_window::FAKE_GAME_ENV;

/// Windows clipboard sequence number: changes whenever the clipboard content changes (the
/// clipboard watch polls this instead of reading the text). Always 0 off Windows.
pub fn clipboard_sequence() -> u32 {
    #[cfg(windows)]
    {
        win32::clipboard_sequence()
    }
    #[cfg(not(windows))]
    {
        0
    }
}

/// Same limit as `MAX_CHAT_LENGTH` in `@uberexile/domain/chat`.
pub const MAX_CHAT_CHARS: usize = 300;
/// The game reads the clipboard on Ctrl+V; give it time before restoring the old contents.
#[cfg(windows)]
const RESTORE_DELAY: Duration = Duration::from_millis(150);

/// Non-empty, one line (no control chars or Unicode line separators), at most 300 chars.
pub fn validate_chat_text(text: &str) -> AppResult<()> {
    if text.trim().is_empty() {
        return Err(AppError::InvalidInput("chat text is empty".into()));
    }
    if text
        .chars()
        .any(|c| c.is_control() || c == '\u{2028}' || c == '\u{2029}')
    {
        return Err(AppError::InvalidInput(
            "chat text must be a single line without control characters".into(),
        ));
    }
    if text.chars().count() > MAX_CHAT_CHARS {
        return Err(AppError::InvalidInput(format!(
            "chat text is longer than {MAX_CHAT_CHARS} characters"
        )));
    }
    Ok(())
}

/// Managed state. One input sequence at a time; the guard frees the slot when dropped.
pub struct GameInput {
    busy: Arc<AtomicBool>,
    fake_exe: Option<String>,
}

impl Default for GameInput {
    fn default() -> Self {
        Self {
            busy: Arc::default(),
            fake_exe: std::env::var(FAKE_GAME_ENV).ok(),
        }
    }
}

pub struct BusyGuard(Arc<AtomicBool>);

impl Drop for BusyGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

impl GameInput {
    /// Claims the input slot, or `Busy` if another sequence is still running.
    pub fn try_begin(&self) -> AppResult<BusyGuard> {
        self.busy
            .compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed)
            .map(|_| BusyGuard(Arc::clone(&self.busy)))
            .map_err(|_| AppError::Busy("another game input is still running".into()))
    }

    pub fn fake_exe(&self) -> Option<String> {
        self.fake_exe.clone()
    }
}

/// Waits (bounded) until the key of the hotkey that started this input is up. Sending input
/// releases the hotkey's modifiers; a key still held would then auto-repeat into the game as a
/// plain key. Input started by a click finds nothing held and goes on at once.
/// Returns whether that key is still held, i.e. whether the modifiers must go down again.
#[cfg(windows)]
fn wait_for_hotkey_release(app: &AppHandle) -> HeldAfter {
    use crate::services::held_keys::{POLL_INTERVAL, RELEASE_TIMEOUT, wait_until_released};

    let released = wait_until_released(RELEASE_TIMEOUT, POLL_INTERVAL, || {
        crate::services::hotkeys::key_held(app)
    });
    if released {
        return HeldAfter::Release;
    }
    log::info!("input: hotkey key still held after {RELEASE_TIMEOUT:?}, sending anyway");
    HeldAfter::PressAgain
}

/// What happens to the modifiers a hotkey left held once input lifted them for its keys.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HeldAfter {
    /// Stay up. Pressing them again could outlast the user's own release (it may land between
    /// reading the key state and sending) and leave the game with Ctrl or Alt held for good,
    /// which pins the item tooltip. Once the hotkey key is up nothing needs them down. A user
    /// still holding Ctrl then has to press it again for the game to see it; its later release
    /// is a no-op.
    Release,
    /// Go down again: the hotkey key is still held (or its release was never reported), and
    /// without them its auto-repeat would reach the game as a plain key (D of Alt+D walks the
    /// character). The race above remains here, but only after a hold of over 500 ms.
    PressAgain,
}

#[cfg(windows)]
fn clip_err(e: tauri_plugin_clipboard_manager::Error) -> AppError {
    AppError::Io(format!("clipboard: {e}"))
}

/// Blocking: save clipboard → set text → focus game → Enter, Ctrl+A, Ctrl+V, Enter → restore.
/// Holds `_guard` until the clipboard is restored. Run it off the main thread.
pub fn send_chat(
    app: &AppHandle,
    text: &str,
    fake_exe: Option<&str>,
    _guard: BusyGuard,
) -> AppResult<()> {
    validate_chat_text(text)?;
    #[cfg(windows)]
    {
        // Checks game + elevation before touching the clipboard.
        let target = win32::prepare(fake_exe)?;
        let clipboard = app.clipboard();
        // Only text can be restored. Non-text content (image, files) is overwritten by the
        // command text, which then stays in the clipboard; clearing would not bring it back.
        let saved = clipboard.read_text().ok();
        clipboard.write_text(text).map_err(clip_err)?;
        let after = wait_for_hotkey_release(app);
        let result = win32::focus_and_paste(&target, after);
        std::thread::sleep(RESTORE_DELAY);
        match saved {
            Some(old) => {
                if let Err(e) = clipboard.write_text(old) {
                    log::warn!("chat: clipboard restore failed: {e}");
                }
            }
            None => log::info!("chat: clipboard had no text, nothing to restore"),
        }
        result
    }
    #[cfg(not(windows))]
    {
        let _ = (app, fake_exe);
        Err(AppError::GameUnavailable(
            "sending chat is only implemented on Windows".into(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_single_line_commands() {
        assert!(validate_chat_text("/invite Some_Exile").is_ok());
        assert!(validate_chat_text("@Some_Exile hi, ünïcödé ok").is_ok());
        assert!(validate_chat_text(&"x".repeat(MAX_CHAT_CHARS)).is_ok());
        // chars, not bytes
        assert!(validate_chat_text(&"ä".repeat(MAX_CHAT_CHARS)).is_ok());
    }

    #[test]
    fn rejects_invalid_text() {
        for bad in [
            "",
            "   ",
            "/invite a\n/exit",
            "/invite a\r",
            "tab\there",
            "sep\u{2028}x",
            "nul\0",
        ] {
            assert!(
                matches!(validate_chat_text(bad), Err(AppError::InvalidInput(_))),
                "{bad:?} should be rejected"
            );
        }
        let too_long = "x".repeat(MAX_CHAT_CHARS + 1);
        assert!(matches!(
            validate_chat_text(&too_long),
            Err(AppError::InvalidInput(_))
        ));
    }

    #[test]
    fn overlapping_sends_are_busy() {
        let input = GameInput::default();
        let first = input.try_begin().expect("first claim");
        assert!(matches!(input.try_begin(), Err(AppError::Busy(_))));
        drop(first);
        assert!(input.try_begin().is_ok());
    }
}
