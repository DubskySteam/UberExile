//! Start / kill the game process. One OS action per user click: starting the
//! game or terminating its process is not gameplay input, and nothing here loops or retries.
//! Pure parts (which exe to launch) are free of Win32 so they are unit-testable.

use std::path::{Path, PathBuf};

use crate::error::{AppError, AppResult};
use crate::game_profiles::profile;
use crate::services::game_window::{FAKE_GAME_ENV, GameId, game_from_exe_path};

/// `PathOfExile_x64.exe` / `Client.exe` are compatibility stubs, not the game, so they are never
/// launched. The exe and stub names come from the game profiles.
fn is_stub(exe: &Path, game: GameId) -> bool {
    exe.file_name().and_then(|n| n.to_str()).is_some_and(|n| {
        let n = n.to_ascii_lowercase();
        profile(game).stub_exes.contains(&n)
    })
}

/// The exe to start for `game`: the remembered `exe_hint` if it is still that game's exe (or the
/// fake game exe), else a known exe in the install folder that holds `logs/Client.txt`.
pub fn resolve_exe(
    game: GameId,
    exe_hint: Option<&str>,
    log_path: Option<&str>,
    fake_exe: Option<&str>,
    exists: impl Fn(&Path) -> bool,
) -> Option<PathBuf> {
    let fits = |p: &Path| {
        is_local_absolute(p)
            && !is_stub(p, game)
            && exists(p)
            && p.to_str()
                .and_then(|s| game_from_exe_path(s, fake_exe))
                .is_some_and(|g| g == game || fake_exe.is_some_and(|f| is_named(p, f)))
    };
    if let Some(hint) = exe_hint.map(PathBuf::from).filter(|p| fits(p)) {
        return Some(hint);
    }
    let install = Path::new(log_path?).parent()?.parent()?;
    profile(game)
        .exes
        .iter()
        .map(|name| install.join(name))
        .find(|p| fits(p))
}

/// `C:\...` only: the paths come from the webview / user settings, so no UNC (`\\host\...`),
/// device (`\\?\`) or relative paths.
fn is_local_absolute(p: &Path) -> bool {
    let b = p.as_os_str().as_encoded_bytes();
    b.len() > 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && matches!(b[2], b'\\' | b'/')
}

fn is_named(p: &Path, name: &str) -> bool {
    p.file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| n.eq_ignore_ascii_case(name.trim()))
}

fn fake_exe() -> Option<String> {
    std::env::var(FAKE_GAME_ENV)
        .ok()
        .filter(|f| !f.trim().is_empty())
}

/// Starts the game detached, with its install folder as the working directory. Returns the exe.
/// Errors: `InvalidInput` (already running), `GameUnavailable` (no exe found), `GameElevated`.
pub fn launch(game: GameId, exe_hint: Option<&str>, log_path: Option<&str>) -> AppResult<String> {
    let fake = fake_exe();
    if is_running(fake.as_deref()) {
        return Err(AppError::InvalidInput("the game is already running".into()));
    }
    let exe =
        resolve_exe(game, exe_hint, log_path, fake.as_deref(), Path::exists).ok_or_else(|| {
            AppError::GameUnavailable(
                "game install not found. Start it once from Steam/the launcher so UberExile can \
                 remember it, or set the Client.txt path in Settings"
                    .into(),
            )
        })?;
    spawn_detached(&exe)?;
    log::info!("game launched: {}", exe.display());
    Ok(exe.display().to_string())
}

#[cfg(windows)]
fn is_running(fake: Option<&str>) -> bool {
    crate::services::game_window::find_game(fake).is_some()
}

#[cfg(not(windows))]
fn is_running(_fake: Option<&str>) -> bool {
    false
}

#[cfg(windows)]
fn spawn_detached(exe: &Path) -> AppResult<()> {
    use std::os::windows::process::CommandExt;
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
    const ERROR_ELEVATION_REQUIRED: i32 = 740;
    let dir = exe.parent().unwrap_or(Path::new("."));
    std::process::Command::new(exe)
        .current_dir(dir)
        .creation_flags(DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP)
        .spawn()
        .map(drop)
        .map_err(|e| match e.raw_os_error() {
            Some(ERROR_ELEVATION_REQUIRED) => AppError::GameElevated(
                "the game needs administrator rights; start it from Steam/the launcher".into(),
            ),
            _ => AppError::Io(format!("could not start {}: {e}", exe.display())),
        })
}

#[cfg(not(windows))]
fn spawn_detached(_exe: &Path) -> AppResult<()> {
    Err(AppError::GameUnavailable(
        "only supported on Windows".into(),
    ))
}

/// Terminates the running game process (the one the window tracker matches). Errors:
/// `GameUnavailable` (not running), `GameElevated` (access denied: game runs as administrator).
#[cfg(windows)]
pub fn kill() -> AppResult<()> {
    use windows::Win32::Foundation::{CloseHandle, E_ACCESSDENIED};
    use windows::Win32::System::Threading::{OpenProcess, PROCESS_TERMINATE, TerminateProcess};
    use windows::Win32::UI::WindowsAndMessaging::GetWindowThreadProcessId;

    let fake = fake_exe();
    let (hwnd, _, exe) = crate::services::game_window::find_game(fake.as_deref())
        .ok_or_else(|| AppError::GameUnavailable("the game is not running".into()))?;
    let mut pid = 0u32;
    // SAFETY: hwnd came from EnumWindows just now; pid is a valid out-pointer.
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    if pid == 0 {
        return Err(AppError::GameUnavailable(
            "the game window just closed".into(),
        ));
    }
    let denied = |e: windows::core::Error| {
        if e.code() == E_ACCESSDENIED {
            AppError::GameElevated("Windows denied closing the game".into())
        } else {
            AppError::Io(format!("could not close the game: {e}"))
        }
    };
    // SAFETY: the handle is opened for this pid only and closed below on every path.
    unsafe {
        let handle = OpenProcess(PROCESS_TERMINATE, false, pid).map_err(denied)?;
        let res = TerminateProcess(handle, 1);
        let _ = CloseHandle(handle);
        res.map_err(denied)?;
    }
    log::info!("game process terminated: {exe} (pid {pid})");
    Ok(())
}

#[cfg(not(windows))]
pub fn kill() -> AppResult<()> {
    Err(AppError::GameUnavailable(
        "only supported on Windows".into(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    const STEAM1: &str = r"D:\Steam\steamapps\common\Path of Exile";
    const STEAM2: &str = r"D:\Steam\steamapps\common\Path of Exile 2";

    fn only(files: &'static [&'static str]) -> impl Fn(&Path) -> bool {
        move |p| files.iter().any(|f| Path::new(f) == p)
    }

    #[test]
    fn prefers_a_valid_remembered_exe() {
        let exe = format!(r"{STEAM1}\PathOfExileSteam.exe");
        let exists = |p: &Path| p == Path::new(&exe);
        let got = resolve_exe(GameId::Poe1, Some(&exe), None, None, exists);
        assert_eq!(got, Some(PathBuf::from(&exe)));
    }

    #[test]
    fn finds_the_exe_next_to_the_log_folder() {
        let log = format!(r"{STEAM2}\logs\Client.txt");
        let exists = only(&[
            r"D:\Steam\steamapps\common\Path of Exile 2\PathOfExile_x64.exe",
            r"D:\Steam\steamapps\common\Path of Exile 2\PathOfExileSteam.exe",
        ]);
        let got = resolve_exe(GameId::Poe2, None, Some(&log), None, exists);
        assert_eq!(
            got,
            Some(PathBuf::from(format!(r"{STEAM2}\PathOfExileSteam.exe")))
        );
    }

    #[test]
    fn rejects_hints_for_the_other_game_missing_files_stubs_and_other_exes() {
        let poe1 = format!(r"{STEAM1}\PathOfExileSteam.exe");
        let stub = format!(r"{STEAM1}\PathOfExile_x64.exe");
        let all = |_: &Path| true;
        assert_eq!(
            resolve_exe(GameId::Poe2, Some(&poe1), None, None, all),
            None
        );
        assert_eq!(
            resolve_exe(GameId::Poe1, Some(&poe1), None, None, |_| false),
            None
        );
        assert_eq!(
            resolve_exe(GameId::Poe1, Some(&stub), None, None, all),
            None
        );
        let other = r"C:\Windows\System32\notepad.exe";
        assert_eq!(
            resolve_exe(GameId::Poe1, Some(other), None, None, all),
            None
        );
        for remote in [
            r"\\evil\share\Path of Exile\PathOfExile.exe",
            r"\\?\C:\Path of Exile\PathOfExile.exe",
            r"Path of Exile\PathOfExile.exe",
        ] {
            assert_eq!(
                resolve_exe(GameId::Poe1, Some(remote), None, None, all),
                None
            );
        }
    }

    #[test]
    fn falls_back_to_the_log_folder_when_the_hint_is_stale() {
        let stale = r"E:\Old\Path of Exile\PathOfExile.exe";
        let log = format!(r"{STEAM1}\logs\Client.txt");
        let exists = only(&[r"D:\Steam\steamapps\common\Path of Exile\PathOfExile.exe"]);
        let got = resolve_exe(GameId::Poe1, Some(stale), Some(&log), None, exists);
        assert_eq!(
            got,
            Some(PathBuf::from(format!(r"{STEAM1}\PathOfExile.exe")))
        );
    }

    #[test]
    fn accepts_the_fake_game_exe_for_testing() {
        let notepad = r"C:\Windows\System32\notepad.exe";
        let got = resolve_exe(
            GameId::Poe1,
            Some(notepad),
            None,
            Some("notepad.exe"),
            |_| true,
        );
        assert_eq!(got, Some(PathBuf::from(notepad)));
    }

    #[test]
    fn nothing_found_without_hint_or_log() {
        assert_eq!(resolve_exe(GameId::Poe1, None, None, None, |_| true), None);
        let dev_log = r"C:\code\uberexile\.dev\Client.txt";
        let got = resolve_exe(GameId::Poe1, None, Some(dev_log), None, |_| false);
        assert_eq!(got, None);
    }
}
