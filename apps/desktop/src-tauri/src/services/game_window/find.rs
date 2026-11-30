//! Finds the game's top-level window by process exe (Windows only).

use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM};
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GW_OWNER, GetWindow, GetWindowThreadProcessId, IsWindowVisible,
};
use windows::core::{BOOL, PWSTR};

use super::{GameId, game_from_exe_path};

/// A visible, unowned top-level window whose process exe is the game.
pub(super) fn match_window(hwnd: HWND, fake_exe: Option<&str>) -> Option<(HWND, GameId, String)> {
    // SAFETY: read-only window queries.
    let top_level =
        unsafe { IsWindowVisible(hwnd).as_bool() && GetWindow(hwnd, GW_OWNER).is_err() };
    if !top_level {
        return None;
    }
    let mut pid = 0u32;
    // SAFETY: pid is a valid out-pointer.
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    let exe = process_exe(pid)?;
    game_from_exe_path(&exe, fake_exe).map(|g| (hwnd, g, exe))
}

fn process_exe(pid: u32) -> Option<String> {
    if pid == 0 {
        return None;
    }
    // SAFETY: the handle is closed below; the buffer and size describe the same allocation.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let res = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &mut len,
        );
        let _ = CloseHandle(handle);
        res.ok()?;
        Some(String::from_utf16_lossy(&buf[..len as usize]))
    }
}

struct Search<'a> {
    fake_exe: Option<&'a str>,
    checked_pids: Vec<u32>,
    hit: Option<(HWND, GameId, String)>,
}

pub(crate) fn find_game(fake_exe: Option<&str>) -> Option<(HWND, GameId, String)> {
    let mut search = Search {
        fake_exe,
        checked_pids: Vec::new(),
        hit: None,
    };
    // SAFETY: `search` outlives the synchronous EnumWindows call that receives a pointer to it.
    let _ = unsafe { EnumWindows(Some(enum_proc), LPARAM(&mut search as *mut Search as isize)) };
    search.hit
}

unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
    // SAFETY: lparam is the `&mut Search` passed by find_game, valid for the whole enumeration.
    let search = unsafe { &mut *(lparam.0 as *mut Search) };
    let mut pid = 0u32;
    // SAFETY: valid out-pointer; read-only queries.
    let top_level = unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        IsWindowVisible(hwnd).as_bool() && GetWindow(hwnd, GW_OWNER).is_err()
    };
    // One OpenProcess per process, not per window.
    if !top_level || search.checked_pids.contains(&pid) {
        return BOOL(1);
    }
    if let Some(hit) = match_window(hwnd, search.fake_exe) {
        search.hit = Some(hit);
        return BOOL(0);
    }
    search.checked_pids.push(pid);
    BOOL(1)
}
