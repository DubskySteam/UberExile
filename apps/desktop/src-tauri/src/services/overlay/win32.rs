//! Win32 helpers for the overlay host. HWNDs cross threads as `isize` (raw pointers aren't Send).

use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GWL_EXSTYLE, GetCursorPos, GetForegroundWindow, GetWindowLongPtrW, SWP_FRAMECHANGED,
    SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SetForegroundWindow, SetWindowLongPtrW,
    SetWindowPos, WS_EX_LAYERED, WS_EX_TRANSPARENT,
};

fn hwnd(raw: isize) -> HWND {
    HWND(raw as *mut _)
}

/// Cursor position in physical screen px (the process is per-monitor DPI aware).
pub fn cursor_pos() -> Option<(i32, i32)> {
    let mut p = POINT::default();
    // SAFETY: `p` is a valid out-pointer.
    unsafe { GetCursorPos(&mut p) }.ok()?;
    Some((p.x, p.y))
}

/// Any mouse button down right now (physical state, also while another window has the capture).
pub fn mouse_button_down() -> bool {
    [VK_LBUTTON, VK_RBUTTON, VK_MBUTTON]
        .into_iter()
        // SAFETY: GetAsyncKeyState has no preconditions; the high bit means "down".
        .any(|vk| unsafe { GetAsyncKeyState(i32::from(vk.0)) } < 0)
}

pub fn foreground() -> isize {
    // SAFETY: no arguments; returns null when no window is foreground.
    unsafe { GetForegroundWindow() }.0 as isize
}

/// Toggles mouse pass-through directly. Tao's own toggle re-runs `ShowWindow(SW_SHOW)`, which
/// can activate the overlay and steal focus from the game. Mirrors tao's styles exactly:
/// `WS_EX_TRANSPARENT | WS_EX_LAYERED` together. Both must go: a layered window without layered
/// attributes is never hit-tested, so clearing only `WS_EX_TRANSPARENT` still passes clicks on.
pub fn set_click_through(raw: isize, on: bool) {
    let h = hwnd(raw);
    let bits = (WS_EX_TRANSPARENT.0 | WS_EX_LAYERED.0) as isize;
    // SAFETY: style read/write + frame refresh on our own window; a stale HWND just fails.
    unsafe {
        let ex = GetWindowLongPtrW(h, GWL_EXSTYLE);
        let next = if on { ex | bits } else { ex & !bits };
        if next != ex {
            SetWindowLongPtrW(h, GWL_EXSTYLE, next);
            let flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED;
            let _ = SetWindowPos(h, None, 0, 0, 0, 0, flags);
        }
    }
}

/// If the overlay is the foreground window (it was just shown, or a widget was clicked), hand
/// focus back to `before`. Only ever restores the window that was focused before; never sends input.
pub fn restore_foreground(before: isize, overlay: isize) {
    if before == 0 || before == overlay || foreground() != overlay {
        return;
    }
    // SAFETY: plain focus call; we are the foreground process at this point, so it is allowed.
    let _ = unsafe { SetForegroundWindow(hwnd(before)) };
}
