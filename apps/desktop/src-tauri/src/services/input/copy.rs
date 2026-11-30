//! Copy hovered item: ONE Ctrl+C (or Ctrl+Alt+C) per call, only while the game is
//! already focused (never steals focus). Waits for the clipboard to change, reads the text and
//! restores the previous clipboard text.

use std::time::{Duration, Instant};

use tauri::AppHandle;

use super::BusyGuard;
use crate::error::{AppError, AppResult};

/// How long the game gets to put the item text into the clipboard.
pub const COPY_TIMEOUT: Duration = Duration::from_millis(300);
#[cfg(windows)]
const POLL_INTERVAL: Duration = Duration::from_millis(10);

/// Polls until the clipboard sequence number differs from `start_seq` and the text can be read
/// (the game may still hold the clipboard open right after the change). `None` on timeout or
/// if the new content has no text (nothing hovered leaves the clipboard unchanged).
pub fn wait_for_new_text(
    start_seq: u32,
    timeout: Duration,
    interval: Duration,
    mut sequence: impl FnMut() -> u32,
    mut read_text: impl FnMut() -> Option<String>,
) -> Option<String> {
    let start = Instant::now();
    loop {
        if sequence() != start_seq {
            if let Some(text) = read_text().filter(|t| !t.trim().is_empty()) {
                return Some(text);
            }
        }
        if start.elapsed() >= timeout {
            return None;
        }
        std::thread::sleep(interval);
    }
}

/// Blocking. Holds `_guard` until the clipboard is restored. Run it off the main thread.
/// Errors: `GameUnavailable` (not running / not focused), `GameElevated`.
pub fn copy_item(
    app: &AppHandle,
    advanced: bool,
    restore_clipboard: bool,
    fake_exe: Option<&str>,
    _guard: BusyGuard,
) -> AppResult<Option<String>> {
    #[cfg(windows)]
    {
        use tauri_plugin_clipboard_manager::ClipboardExt;

        use super::win32;

        let target = win32::prepare(fake_exe)?;
        if !win32::is_foreground(&target) {
            return Err(AppError::GameUnavailable(
                "the game is not focused, so there is no hovered item to copy".into(),
            ));
        }
        let clipboard = app.clipboard();
        let saved = clipboard.read_text().ok();
        let start_seq = win32::clipboard_sequence();
        win32::press_copy(advanced)?;
        let text = wait_for_new_text(
            start_seq,
            COPY_TIMEOUT,
            POLL_INTERVAL,
            win32::clipboard_sequence,
            || clipboard.read_text().ok(),
        );
        // Unchanged clipboard (timeout) needs no restore. Non-text old content can't be restored.
        if text.is_some() && restore_clipboard {
            match saved {
                Some(old) => {
                    if let Err(e) = clipboard.write_text(old) {
                        log::warn!("copy item: clipboard restore failed: {e}");
                    }
                }
                // Non-text old content (image, files) can't be brought back; at least don't
                // leave the item text behind.
                None => {
                    if let Err(e) = clipboard.clear() {
                        log::warn!("copy item: clipboard clear failed: {e}");
                    }
                }
            }
        }
        Ok(text)
    }
    #[cfg(not(windows))]
    {
        let _ = (app, advanced, restore_clipboard, fake_exe);
        Err(AppError::GameUnavailable(
            "copying items is only implemented on Windows".into(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    const TICK: Duration = Duration::from_millis(1);

    #[test]
    fn returns_text_once_the_sequence_changes() {
        let calls = Cell::new(0u32);
        let seq = || {
            calls.set(calls.get() + 1);
            if calls.get() > 3 { 8 } else { 7 }
        };
        let text = wait_for_new_text(7, COPY_TIMEOUT, TICK, seq, || Some("Rarity: Rare".into()));
        assert_eq!(text.as_deref(), Some("Rarity: Rare"));
        assert_eq!(calls.get(), 4);
    }

    #[test]
    fn retries_while_the_clipboard_is_still_busy() {
        let reads = Cell::new(0u32);
        let read = || {
            reads.set(reads.get() + 1);
            (reads.get() > 2).then(|| "Item Class: Rings".to_string())
        };
        let text = wait_for_new_text(1, COPY_TIMEOUT, TICK, || 2, read);
        assert_eq!(text.as_deref(), Some("Item Class: Rings"));
        assert_eq!(reads.get(), 3);
    }

    #[test]
    fn none_when_nothing_changes() {
        let start = Instant::now();
        let text = wait_for_new_text(
            5,
            Duration::from_millis(20),
            TICK,
            || 5,
            || panic!("must not read an unchanged clipboard"),
        );
        assert_eq!(text, None);
        assert!(start.elapsed() >= Duration::from_millis(20));
    }

    #[test]
    fn none_when_new_content_has_no_text() {
        let text = wait_for_new_text(5, Duration::from_millis(20), TICK, || 6, || None);
        assert_eq!(text, None);
        let blank = wait_for_new_text(
            5,
            Duration::from_millis(20),
            TICK,
            || 6,
            || Some(" ".into()),
        );
        assert_eq!(blank, None);
    }
}
