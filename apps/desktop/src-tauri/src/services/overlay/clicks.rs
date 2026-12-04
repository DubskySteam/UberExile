//! Click watch for "close the popup on a left click outside it". A passive low-level mouse hook
//! on its own thread, installed only while TS asks for it (a popup is open) and removed right
//! after. It only observes: every event goes on to the next hook unchanged, nothing is sent.

use tauri::AppHandle;

use crate::error::AppResult;

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use std::sync::mpsc::{Sender, channel};
    use std::thread::JoinHandle;

    use tauri::{AppHandle, Manager};
    use tauri_specta::Event;
    use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::Threading::GetCurrentThreadId;
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetMessageW, MSG, MSLLHOOKSTRUCT, PM_NOREMOVE, PeekMessageW,
        PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, WH_MOUSE_LL, WM_LBUTTONDOWN,
        WM_QUIT,
    };

    use super::super::{OverlayHost, layout};
    use crate::error::{AppError, AppResult};
    use crate::events::OverlayClickOutside;

    /// The hook procedure has no user data, so the running watch's sender lives here.
    static CLICKS: Mutex<Option<Sender<(i32, i32)>>> = Mutex::new(None);
    /// The running hook thread: its id (for WM_QUIT) and handle (joined on stop, so an old
    /// thread can never clear a newer watch's sender). None = not watching.
    static HOOK_THREAD: Mutex<Option<(u32, JoinHandle<()>)>> = Mutex::new(None);

    fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
        m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// Kept tiny: Windows drops hooks that answer slowly. Only hands the point to the emitter;
    /// a busy lock or a closed channel just loses that one click (the hook stays passive).
    unsafe extern "system" fn mouse_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 && wparam.0 as u32 == WM_LBUTTONDOWN {
            // SAFETY: for WH_MOUSE_LL with code >= 0, lparam points to an MSLLHOOKSTRUCT.
            let info = unsafe { &*(lparam.0 as *const MSLLHOOKSTRUCT) };
            if let Ok(guard) = CLICKS.try_lock()
                && let Some(tx) = guard.as_ref()
            {
                let _ = tx.send((info.pt.x, info.pt.y));
            }
        }
        // SAFETY: passes the event on unchanged, as every hook must.
        unsafe { CallNextHookEx(None, code, wparam, lparam) }
    }

    pub fn set(app: &AppHandle, on: bool) -> AppResult<()> {
        let mut running = lock(&HOOK_THREAD);
        if on && running.is_none() {
            *running = Some(start(app)?);
        } else if !on && let Some((tid, handle)) = running.take() {
            // SAFETY: posting to our own hook thread; it unhooks and exits on WM_QUIT.
            match unsafe { PostThreadMessageW(tid, WM_QUIT, WPARAM(0), LPARAM(0)) } {
                // Quick: the thread only unhooks and drops its sender.
                Ok(()) => {
                    let _ = handle.join();
                }
                // The thread is already gone (its queue exists from the start); nothing to join.
                Err(e) => log::warn!("overlay clicks: stop failed: {e}"),
            }
        }
        Ok(())
    }

    fn start(app: &AppHandle) -> AppResult<(u32, JoinHandle<()>)> {
        let (tx, rx) = channel::<(i32, i32)>();
        let emitter = app.clone();
        std::thread::Builder::new()
            .name("overlay-click-emit".into())
            .spawn(move || {
                // Ends when the hook thread drops the sender.
                for (x, y) in rx {
                    let host = emitter.state::<OverlayHost>();
                    let shown = *lock(&host.shared.shown);
                    let regions = lock(&host.shared.regions);
                    if layout::click_is_outside(shown.as_ref(), &regions, x, y)
                        && let Err(e) = (OverlayClickOutside { x, y }).emit(&emitter)
                    {
                        log::warn!("overlay clicks: emit failed: {e}");
                    }
                }
            })?;
        let (tid_tx, tid_rx) = channel::<AppResult<u32>>();
        let handle = std::thread::Builder::new()
            .name("overlay-click-hook".into())
            .spawn(move || hook_thread(tx, &tid_tx))?;
        let tid = tid_rx
            .recv()
            .map_err(|_| AppError::Tauri("click watch thread ended early".into()))??;
        Ok((tid, handle))
    }

    fn hook_thread(tx: Sender<(i32, i32)>, tid_tx: &Sender<AppResult<u32>>) {
        let mut msg = MSG::default();
        // SAFETY: creates this thread's message queue so WM_QUIT can be posted right away.
        unsafe {
            let _ = PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE);
        }
        // SAFETY: a global low-level hook needs no module handle; the procedure lives in this
        // process for the hook's whole life (unhooked below before the thread exits).
        let hook = match unsafe { SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_proc), None, 0) } {
            Ok(h) => h,
            Err(e) => {
                let _ = tid_tx.send(Err(AppError::Tauri(format!("mouse hook failed: {e}"))));
                return;
            }
        };
        *lock(&CLICKS) = Some(tx);
        // SAFETY: no preconditions.
        let _ = tid_tx.send(Ok(unsafe { GetCurrentThreadId() }));
        // SAFETY: plain message loop on this thread; LL hooks are called from it.
        while unsafe { GetMessageW(&mut msg, None, 0, 0) }.0 > 0 {}
        // SAFETY: the hook was installed above by this thread.
        let _ = unsafe { UnhookWindowsHookEx(hook) };
        // Dropping the sender ends the emitter thread.
        *lock(&CLICKS) = None;
    }
}

/// Starts or stops the click watch (idempotent). Errors if the hook can't be installed.
pub fn set_watch(app: &AppHandle, on: bool) -> AppResult<()> {
    #[cfg(windows)]
    {
        imp::set(app, on)
    }
    #[cfg(not(windows))]
    {
        let _ = (app, on);
        Ok(())
    }
}
