//! Tracks the game window: running/focused state, client rect and exe path.
//! Win32 work (event hooks + 1 s poll on its own thread) lives in `win32.rs`; this file holds
//! the pure parts (exe → game, change detection) and the managed state.

#[cfg(windows)]
mod find;
#[cfg(windows)]
mod win32;

/// Used by `services::input` to target the game window.
#[cfg(windows)]
pub(crate) use find::find_game;

/// Is `hwnd` (raw) the game's window? Live check used by the overlay host.
#[cfg(windows)]
pub(crate) fn is_game_hwnd(hwnd: isize) -> bool {
    let fake_exe = std::env::var(FAKE_GAME_ENV).ok();
    let hwnd = windows::Win32::Foundation::HWND(hwnd as *mut _);
    find::match_window(hwnd, fake_exe.as_deref()).is_some()
}

use std::sync::{Arc, Mutex};

use tauri::AppHandle;
use tauri_specta::Event;

use crate::error::AppResult;
pub use crate::events::{GameWindow, GameWindowStatus};
use crate::game_profiles::{ALL_GAMES, profile};
pub use crate::types::{ClientRect, GameId};

/// Env var that makes any process with this exe name count as the game (poe1), for testing.
pub const FAKE_GAME_ENV: &str = "UBEREXILE_FAKE_GAME_EXE";

/// Game exes all start with the profile's prefix (`PathOfExile`: standalone, Steam, KG; PoE2
/// reuses the names). A prefix match, because only `PathOfExile.exe` is confirmed.
fn is_game_exe(exe_lower: &str) -> bool {
    exe_lower.ends_with(".exe")
        && ALL_GAMES
            .iter()
            .any(|g| exe_lower.starts_with(&profile(*g).exe_prefix.to_ascii_lowercase()))
}

/// Maps a full exe path to a game, or `None` if it isn't the game.
/// PoE2 reuses the PoE1 exe names, so the install folder decides (`Path of Exile 2` → poe2).
pub fn game_from_exe_path(exe_path: &str, fake_exe: Option<&str>) -> Option<GameId> {
    let normalized = exe_path.replace('/', "\\");
    let mut parts = normalized.rsplit('\\');
    let exe = parts.next()?.to_ascii_lowercase();
    if fake_exe.is_some_and(|f| !f.trim().is_empty() && f.trim().eq_ignore_ascii_case(&exe)) {
        return Some(GameId::Poe1);
    }
    if !is_game_exe(&exe) {
        return None;
    }
    let poe2_folder = &profile(GameId::Poe2).install_folder;
    let is_poe2 = parts.any(|dir| dir.trim().eq_ignore_ascii_case(poe2_folder));
    Some(if is_poe2 { GameId::Poe2 } else { GameId::Poe1 })
}

/// Holds the latest snapshot; `update` returns the new value only if it differs.
#[derive(Debug)]
pub struct ChangeDetector {
    last: GameWindow,
}

impl Default for ChangeDetector {
    fn default() -> Self {
        Self {
            last: GameWindow::NOT_RUNNING,
        }
    }
}

impl ChangeDetector {
    pub fn update(&mut self, next: GameWindow) -> Option<&GameWindow> {
        if next == self.last {
            return None;
        }
        self.last = next;
        Some(&self.last)
    }
}

/// Managed state (`app.manage`). The tracker thread writes `current`; the command reads it.
#[derive(Default)]
pub struct GameWindowTracker {
    current: Arc<Mutex<GameWindow>>,
}

impl GameWindowTracker {
    /// Starts the tracker thread (lives for the whole app). Call once from `setup`.
    pub fn start(&self, app: AppHandle) -> AppResult<()> {
        #[cfg(windows)]
        {
            let fake_exe = std::env::var(FAKE_GAME_ENV).ok();
            win32::spawn(app, Arc::clone(&self.current), fake_exe)?;
        }
        #[cfg(not(windows))]
        {
            let _ = app;
            log::warn!("game window: tracking is only implemented on Windows");
        }
        Ok(())
    }

    pub fn current(&self) -> GameWindow {
        self.current
            .lock()
            .expect("game window lock poisoned")
            .clone()
    }
}

/// Stores the snapshot and emits it if it changed. Called from the tracker thread.
pub fn publish(
    app: &AppHandle,
    detector: &mut ChangeDetector,
    shared: &Mutex<GameWindow>,
    next: GameWindow,
) {
    if let Some(changed) = detector.update(next) {
        let prev = std::mem::replace(
            &mut *shared.lock().expect("game window lock poisoned"),
            changed.clone(),
        );
        if prev.state != changed.state {
            log::info!("game window: {:?} {:?}", changed.state, changed.game);
        }
        if let Err(e) = changed.clone().emit(app) {
            log::warn!("game window: emit failed: {e}");
        }
        crate::services::overlay::schedule(app, false);
        crate::services::hotkeys::wake(app);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const STEAM_POE1: &str =
        r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile\PathOfExileSteam.exe";
    const STEAM_POE2: &str =
        r"D:\SteamLibrary\steamapps\common\Path of Exile 2\PathOfExile_x64Steam.exe";

    #[test]
    fn maps_exe_and_folder_to_game() {
        assert_eq!(game_from_exe_path(STEAM_POE1, None), Some(GameId::Poe1));
        assert_eq!(game_from_exe_path(STEAM_POE2, None), Some(GameId::Poe2));
        assert_eq!(
            game_from_exe_path(
                r"C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\PathOfExile.exe",
                None
            ),
            Some(GameId::Poe2)
        );
        assert_eq!(
            game_from_exe_path(r"C:\Games\poe\PATHOFEXILE_X64.EXE", None),
            Some(GameId::Poe1)
        );
        assert_eq!(
            game_from_exe_path("C:/Games/poe/PathOfExile.exe", None),
            Some(GameId::Poe1)
        );
    }

    #[test]
    fn rejects_other_exes_and_lookalike_folders() {
        assert_eq!(game_from_exe_path(r"C:\Windows\notepad.exe", None), None);
        assert_eq!(
            game_from_exe_path(r"C:\Path of Exile\launcher.exe", None),
            None
        );
        assert_eq!(
            game_from_exe_path(r"C:\Path of Exile\PathOfExile.dll", None),
            None
        );
        assert_eq!(
            game_from_exe_path(r"C:\Games\PathOfExile_KG.exe", None),
            Some(GameId::Poe1)
        );
        assert_eq!(game_from_exe_path("", None), None);
        // "Path of Exile 2 Tools" is not the PoE2 install folder.
        assert_eq!(
            game_from_exe_path(r"C:\Path of Exile 2 Tools\PathOfExile.exe", None),
            Some(GameId::Poe1)
        );
    }

    #[test]
    fn fake_exe_counts_as_poe1() {
        let notepad = r"C:\Windows\System32\notepad.exe";
        assert_eq!(
            game_from_exe_path(notepad, Some("Notepad.exe")),
            Some(GameId::Poe1)
        );
        assert_eq!(game_from_exe_path(notepad, Some("  ")), None);
        assert_eq!(game_from_exe_path(notepad, Some("calc.exe")), None);
    }

    #[test]
    fn change_detector_dedupes() {
        let mut d = ChangeDetector::default();
        assert!(d.update(GameWindow::NOT_RUNNING).is_none());
        let focused = GameWindow {
            state: GameWindowStatus::Focused,
            game: Some(GameId::Poe1),
            client_rect: Some(ClientRect {
                x: 0,
                y: 0,
                width: 1920,
                height: 1080,
            }),
            exe_path: Some(STEAM_POE1.into()),
        };
        assert_eq!(d.update(focused.clone()), Some(&focused));
        assert!(d.update(focused.clone()).is_none());
        let moved = GameWindow {
            client_rect: Some(ClientRect {
                x: 10,
                y: 0,
                width: 1920,
                height: 1080,
            }),
            ..focused.clone()
        };
        assert!(d.update(moved).is_some());
        let background = GameWindow {
            state: GameWindowStatus::Background,
            ..focused
        };
        assert!(d.update(background).is_some());
        assert!(d.update(GameWindow::NOT_RUNNING).is_some());
    }
}
