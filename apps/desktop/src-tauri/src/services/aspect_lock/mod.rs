//! Aspect-ratio lock for the main window. Tauri 2.12 has no aspect-ratio API, so on
//! Windows the main window is subclassed: while locked, the edges don't resize (hit-test answers
//! `HTBORDER`) and a corner drag keeps the client area at 16:9. Maximize and Snap stay native.
//! The setting lives in TS (`lockAspectRatio`) and is pushed here with `window_set_aspect_lock`.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager, PhysicalSize};

use super::MAIN_WINDOW;
use crate::error::AppResult;

/// On until TS sends the saved setting (default on), so the first frames already behave.
static LOCKED: AtomicBool = AtomicBool::new(true);

/// The side or corner a sizing drag moves.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Grip {
    Left,
    Right,
    Top,
    Bottom,
    TopLeft,
    TopRight,
    BottomLeft,
    BottomRight,
}

/// Window rect in physical px (Win32 `RECT` layout).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Rect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

fn ratio_h(w: i32) -> i32 {
    (f64::from(w) * 9.0 / 16.0).round() as i32
}

fn ratio_w(h: i32) -> i32 {
    (f64::from(h) * 16.0 / 9.0).round() as i32
}

/// The sizing rect adjusted so the client area (rect minus `frame` = window − client size) is
/// 16:9 and at least `min_client_w` wide. A side drag keeps its own dimension; on a corner the side
/// that moved further (relative to 16:9) leads, so the frame follows the mouse. The edges opposite
/// the grip stay put.
pub fn constrain_sizing(rect: Rect, grip: Grip, frame: (i32, i32), min_client_w: i32) -> Rect {
    let cw = (rect.right - rect.left - frame.0).max(1);
    let ch = (rect.bottom - rect.top - frame.1).max(1);
    let width_leads = match grip {
        Grip::Left | Grip::Right => true,
        Grip::Top | Grip::Bottom => false,
        _ => i64::from(cw) * 9 >= i64::from(ch) * 16,
    };
    let (mut w, mut h) = if width_leads {
        (cw, ratio_h(cw))
    } else {
        (ratio_w(ch), ch)
    };
    if w < min_client_w {
        w = min_client_w;
        h = ratio_h(w);
    }
    let (ww, wh) = (w + frame.0, h + frame.1);
    let keep_right = matches!(grip, Grip::Left | Grip::TopLeft | Grip::BottomLeft);
    let keep_bottom = matches!(grip, Grip::Top | Grip::TopLeft | Grip::TopRight);
    let (left, right) = if keep_right {
        (rect.right - ww, rect.right)
    } else {
        (rect.left, rect.left + ww)
    };
    let (top, bottom) = if keep_bottom {
        (rect.bottom - wh, rect.bottom)
    } else {
        (rect.top, rect.top + wh)
    };
    Rect {
        left,
        top,
        right,
        bottom,
    }
}

/// Largest 16:9 size inside `w`×`h` (used when the lock is turned on, so the window never grows
/// off screen). The window can't be smaller than its 16:9 minimum (960×540 × scale), so the result
/// is never below that minimum either.
pub fn fit_inside(w: u32, h: u32) -> (u32, u32) {
    let (wi, hi) = (w as i32, h as i32);
    if ratio_h(wi) <= hi {
        (w, ratio_h(wi) as u32)
    } else {
        (ratio_w(hi) as u32, h)
    }
}

/// Turns the lock on or off. Turning it on reshapes the window to the largest 16:9 inside its
/// current size, unless it is maximized or minimized.
pub fn set_locked(app: &AppHandle, enabled: bool) -> AppResult<()> {
    LOCKED.store(enabled, Ordering::Relaxed);
    if !enabled {
        return Ok(());
    }
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return Ok(());
    };
    if window.is_maximized()? || window.is_minimized()? || window.is_fullscreen()? {
        return Ok(());
    }
    let size = window.inner_size()?;
    let (w, h) = fit_inside(size.width, size.height);
    if size.width.abs_diff(w) > 1 || size.height.abs_diff(h) > 1 {
        window.set_size(PhysicalSize::new(w, h))?;
    }
    Ok(())
}

/// Subclasses the main window. Call once in setup (main thread, which owns the window).
#[cfg(windows)]
pub fn install(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    match window.hwnd() {
        Ok(h) => {
            if !win32::install(h.0 as isize) {
                log::warn!("aspect lock: subclassing the main window failed");
            }
        }
        Err(e) => log::warn!("aspect lock: no main window handle: {e}"),
    }
}

/// No-op off Windows: the lock only exists there.
#[cfg(not(windows))]
pub fn install(_app: &AppHandle) {}

#[cfg(windows)]
mod win32 {
    use std::sync::atomic::Ordering;

    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
    use windows::Win32::UI::HiDpi::GetDpiForWindow;
    use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClientRect, GetWindowRect, HTBORDER, HTBOTTOM, HTLEFT, HTRIGHT, HTTOP, WM_NCHITTEST,
        WM_SIZING, WMSZ_BOTTOM, WMSZ_BOTTOMLEFT, WMSZ_BOTTOMRIGHT, WMSZ_LEFT, WMSZ_RIGHT, WMSZ_TOP,
        WMSZ_TOPLEFT, WMSZ_TOPRIGHT,
    };

    use super::{Grip, LOCKED, Rect, constrain_sizing};
    use crate::services::main_window::MIN_W;

    const SUBCLASS_ID: usize = 0x5545_4c4b;

    pub fn install(raw: isize) -> bool {
        // SAFETY: `raw` is the main window's HWND and this runs on the thread that owns it (Tauri
        // setup). The subclass proc only touches the arguments of the messages it handles.
        unsafe { SetWindowSubclass(HWND(raw as *mut _), Some(subclass_proc), SUBCLASS_ID, 0) }
            .as_bool()
    }

    fn grip_of(wmsz: u32) -> Option<Grip> {
        Some(match wmsz {
            WMSZ_LEFT => Grip::Left,
            WMSZ_RIGHT => Grip::Right,
            WMSZ_TOP => Grip::Top,
            WMSZ_BOTTOM => Grip::Bottom,
            WMSZ_TOPLEFT => Grip::TopLeft,
            WMSZ_TOPRIGHT => Grip::TopRight,
            WMSZ_BOTTOMLEFT => Grip::BottomLeft,
            WMSZ_BOTTOMRIGHT => Grip::BottomRight,
            _ => return None,
        })
    }

    /// Window size minus client size (title bar + borders), physical px.
    fn frame_of(hwnd: HWND) -> Option<(i32, i32)> {
        let (mut wr, mut cr) = (RECT::default(), RECT::default());
        // SAFETY: valid HWND from the message; both RECTs are live locals.
        unsafe { GetWindowRect(hwnd, &mut wr).ok()? };
        // SAFETY: as above.
        unsafe { GetClientRect(hwnd, &mut cr).ok()? };
        Some((
            (wr.right - wr.left) - (cr.right - cr.left),
            (wr.bottom - wr.top) - (cr.bottom - cr.top),
        ))
    }

    unsafe extern "system" fn subclass_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
        _id: usize,
        _data: usize,
    ) -> LRESULT {
        // SAFETY: called by comctl32 on the window's thread with that message's arguments.
        let next = unsafe { DefSubclassProc(hwnd, msg, wparam, lparam) };
        if !LOCKED.load(Ordering::Relaxed) {
            return next;
        }
        match msg {
            // Edges don't resize while locked: only the corners (which keep 16:9) do.
            WM_NCHITTEST => {
                let edge = [HTLEFT, HTRIGHT, HTTOP, HTBOTTOM].map(|h| h as isize);
                if edge.contains(&next.0) {
                    LRESULT(HTBORDER as isize)
                } else {
                    next
                }
            }
            WM_SIZING => {
                let rect = lparam.0 as *mut RECT;
                let (Some(grip), Some(frame)) = (grip_of(wparam.0 as u32), frame_of(hwnd)) else {
                    return next;
                };
                if rect.is_null() {
                    return next;
                }
                // SAFETY: for WM_SIZING, lParam points to the drag RECT, valid during the call.
                let r = unsafe { &mut *rect };
                // SAFETY: valid HWND from the message.
                let dpi = unsafe { GetDpiForWindow(hwnd) }.max(96);
                let min_w = (MIN_W * f64::from(dpi) / 96.0).round() as i32;
                let out = constrain_sizing(
                    Rect {
                        left: r.left,
                        top: r.top,
                        right: r.right,
                        bottom: r.bottom,
                    },
                    grip,
                    frame,
                    min_w,
                );
                (r.left, r.top, r.right, r.bottom) = (out.left, out.top, out.right, out.bottom);
                LRESULT(1)
            }
            _ => next,
        }
    }
}

#[cfg(test)]
mod tests;
