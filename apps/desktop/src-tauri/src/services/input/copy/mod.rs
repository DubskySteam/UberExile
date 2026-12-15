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

/// Pure: Ctrl+C (Ctrl+Alt+C when `advanced`) as (key, up) steps. Held modifiers go up first
/// (a held Shift would spoil Ctrl+C); they come back down last, in the same batch, only for
/// `HeldAfter::PressAgain` (see there).
pub fn copy_steps<K: Copy>(
    held: &[K],
    keys: CopyKeys<K>,
    advanced: bool,
    after: HeldAfter,
) -> Vec<(K, bool)> {
    let mut steps: Vec<(K, bool)> = held.iter().map(|&k| (k, true)).collect();
    steps.push((keys.ctrl, false));
    if advanced {
        steps.push((keys.alt, false));
    }
    steps.extend([(keys.c, false), (keys.c, true)]);
    if advanced {
        steps.push((keys.alt, true));
    }
    steps.push((keys.ctrl, true));
    if after == HeldAfter::PressAgain {
        steps.extend(held.iter().map(|&k| (k, false)));
    }
    steps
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
mod tests {
    use std::cell::Cell;

    use super::*;

    const TICK: Duration = Duration::from_millis(1);
    const KEYS: CopyKeys<&str> = CopyKeys {
        ctrl: "ctrl",
        alt: "alt",
        c: "c",
    };

    #[test]
    fn copy_without_held_modifiers_is_the_plain_chord() {
        assert_eq!(
            copy_steps(&[], KEYS, false, HeldAfter::Release),
            [("ctrl", false), ("c", false), ("c", true), ("ctrl", true)]
        );
    }

    #[test]
    fn held_modifiers_stay_up_once_the_hotkey_key_is_up() {
        // Alt+F tapped, Alt still down when read: pressing it again could come after the
        // user's own release and leave Alt held in the game (the tooltip stays pinned).
        assert_eq!(
            copy_steps(&["lalt"], KEYS, true, HeldAfter::Release),
            [
                ("lalt", true),
                ("ctrl", false),
                ("alt", false),
                ("c", false),
                ("c", true),
                ("alt", true),
                ("ctrl", true),
            ]
        );
    }

    #[test]
    fn a_held_ctrl_is_lifted_for_the_plain_copy_and_stays_up() {
        assert_eq!(
            copy_steps(&["lctrl"], KEYS, false, HeldAfter::Release),
            [
                ("lctrl", true),
                ("ctrl", false),
                ("c", false),
                ("c", true),
                ("ctrl", true),
            ]
        );
    }

    #[test]
    fn held_modifiers_come_back_down_while_the_hotkey_key_is_held() {
        // Alt+D held (popup closes on release): Alt is up for the advanced copy and down again
        // after it, so D's auto-repeat still matches the hotkey instead of walking the character.
        assert_eq!(
            copy_steps(&["lalt"], KEYS, true, HeldAfter::PressAgain),
            [
                ("lalt", true),
                ("ctrl", false),
                ("alt", false),
                ("c", false),
                ("c", true),
                ("alt", true),
                ("ctrl", true),
                ("lalt", false),
            ]
        );
    }

    #[test]
    fn any_window_of_the_game_process_counts_as_the_game() {
        assert_eq!(classify_foreground(11, 42, 42, 99), Foreground::Game);
        assert_eq!(classify_foreground(12, 42, 42, 99), Foreground::Game);
    }

    #[test]
    fn refocuses_only_when_our_overlay_is_in_front() {
        assert_eq!(classify_foreground(99, 7, 42, 99), Foreground::Overlay);
        assert_eq!(classify_foreground(13, 7, 42, 99), Foreground::Other);
        // No foreground window, or no overlay yet: never the overlay.
        assert_eq!(classify_foreground(0, 0, 42, 0), Foreground::Other);
        assert_eq!(classify_foreground(13, 7, 42, 0), Foreground::Other);
        // Unknown process is never the game.
        assert_eq!(classify_foreground(13, 0, 0, 99), Foreground::Other);
    }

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
