//! Copy hovered item: ONE Ctrl+C (or Ctrl+Alt+C) per call, only while the game (or our own
//! overlay, which then hands focus back to the game) is in front; never takes focus from another
//! app. Waits for the clipboard to change, reads the text and restores the previous clipboard text.

use std::time::{Duration, Instant};

use tauri::AppHandle;

use super::{BusyGuard, HeldAfter};
use crate::error::{AppError, AppResult};

/// How long the game gets to put the item text into the clipboard.
pub const COPY_TIMEOUT: Duration = Duration::from_millis(300);
#[cfg(windows)]
const POLL_INTERVAL: Duration = Duration::from_millis(10);

/// Shown when the game isn't in front, so the item under the cursor can't be copied.
const NOT_FOCUSED: &str = "Click into the game first, then press the hotkey again.";

/// The window in front when a copy is asked for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Foreground {
    /// Any top-level window of the game process.
    Game,
    /// Our overlay (a click on a widget can bring it to the front): focus goes back to the game.
    Overlay,
    Other,
}

/// Pure: the overlay check comes first; a zero handle (no foreground window) is never the
/// overlay, and pid 0 (unknown process) is never the game.
pub fn classify_foreground(fg: isize, fg_pid: u32, game_pid: u32, overlay: isize) -> Foreground {
    if fg != 0 && fg == overlay {
        Foreground::Overlay
    } else if fg_pid != 0 && fg_pid == game_pid {
        Foreground::Game
    } else {
        Foreground::Other
    }
}

/// The keys of the copy chord (virtual-key codes on Windows; plain values in tests).
#[derive(Debug, Clone, Copy)]
pub struct CopyKeys<K> {
    pub ctrl: K,
    pub alt: K,
    pub c: K,
}

/// How long the copy chord's modifiers stay down after C before they go up: a few game frames.
/// Sent in the same instant, PoE2 took our Alt down but missed its up and kept Alt held (the
/// item tooltip stays pinned until Alt is tapped); a user's own later release used to hide that.
pub const RELEASE_GAP: Duration = Duration::from_millis(50);

/// The copy as two batches of (key, up) steps, sent `RELEASE_GAP` apart.
#[derive(Debug, PartialEq, Eq)]
pub struct CopyBatches<K> {
    /// Held modifiers up, the chord down, C up.
    pub press: Vec<(K, bool)>,
    /// The chord's modifiers up, then held modifiers down again for `HeldAfter::PressAgain`.
    pub release: Vec<(K, bool)>,
}

/// Pure: Ctrl+C (Ctrl+Alt+C when `advanced`). Held modifiers go up first (a held Shift would
/// spoil Ctrl+C); they come back down last only for `HeldAfter::PressAgain` (see there).
pub fn copy_steps<K: Copy>(
    held: &[K],
    keys: CopyKeys<K>,
    advanced: bool,
    after: HeldAfter,
) -> CopyBatches<K> {
    let mut press: Vec<(K, bool)> = held.iter().map(|&k| (k, true)).collect();
    press.push((keys.ctrl, false));
    if advanced {
        press.push((keys.alt, false));
    }
    press.extend([(keys.c, false), (keys.c, true)]);
    let mut release = Vec::new();
    if advanced {
        release.push((keys.alt, true));
    }
    release.push((keys.ctrl, true));
    if after == HeldAfter::PressAgain {
        release.extend(held.iter().map(|&k| (k, false)));
    }
    CopyBatches { press, release }
}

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
        if sequence() != start_seq
            && let Some(text) = read_text().filter(|t| !t.trim().is_empty())
        {
            return Some(text);
        }
        if start.elapsed() >= timeout {
            return None;
        }
        std::thread::sleep(interval);
    }
}

/// Blocking. Holds `_guard` until the clipboard is restored. Run it off the main thread.
/// Errors: `GameUnavailable` (not running / another app in front), `GameElevated`.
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
        match win32::foreground(&target, crate::services::overlay::overlay_hwnd(app)) {
            Foreground::Game => {}
            // Hotkeys also fire while the overlay is in front; the item is still under the
            // cursor in the game, so hand focus back to it (never to anything else) first.
            Foreground::Overlay => win32::focus_game(&target)?,
            Foreground::Other => return Err(AppError::GameUnavailable(NOT_FOCUSED.into())),
        }
        let clipboard = app.clipboard();
        let saved = clipboard.read_text().ok();
        let after = super::wait_for_hotkey_release(app);
        let start_seq = win32::clipboard_sequence();
        win32::press_copy(advanced, after)?;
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
mod tests;
