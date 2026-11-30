//! Win32 tracker thread. It runs a message loop so `SetWinEventHook` (out-of-context) callbacks
//! and a 1 s thread timer arrive on it. The loop sleeps in `GetMessageW`, so idle cost is close to zero.
//! It only reads window position and focus, and never sends input.
//! The thread lives as long as the app, so it has no stop flag.

use std::cell::RefCell;
use std::sync::{Arc, Mutex};

use tauri::AppHandle;
use windows::Win32::Foundation::{HWND, POINT, RECT};
use windows::Win32::Graphics::Gdi::ClientToScreen;
use windows::Win32::UI::Accessibility::{HWINEVENTHOOK, SetWinEventHook, UnhookWinEvent};
use windows::Win32::UI::WindowsAndMessaging::{
    CHILDID_SELF, EVENT_OBJECT_LOCATIONCHANGE, EVENT_SYSTEM_FOREGROUND, GetClientRect,
    GetForegroundWindow, GetMessageW, GetWindowThreadProcessId, IsIconic, IsWindow, MSG,
    OBJID_WINDOW, SetTimer, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS, WM_TIMER,
};

use super::find::{find_game, match_window};
use super::{ChangeDetector, ClientRect, GameId, GameWindow, GameWindowStatus, publish};
use crate::error::AppResult;

const POLL_MS: u32 = 1000;

struct Found {
    hwnd: HWND,
    game: GameId,
    exe_path: String,
    location_hook: HWINEVENTHOOK,
}

struct Ctx {
    app: AppHandle,
    shared: Arc<Mutex<GameWindow>>,
    fake_exe: Option<String>,
    detector: ChangeDetector,
    found: Option<Found>,
}

thread_local! {
    static CTX: RefCell<Option<Ctx>> = const { RefCell::new(None) };
}

pub fn spawn(
    app: AppHandle,
    shared: Arc<Mutex<GameWindow>>,
    fake_exe: Option<String>,
) -> AppResult<()> {
    std::thread::Builder::new()
        .name("game-window".into())
        .spawn(move || {
            CTX.with_borrow_mut(|c| {
                *c = Some(Ctx {
                    app,
                    shared,
                    fake_exe,
                    detector: ChangeDetector::default(),
                    found: None,
                });
            });
            run_loop();
        })?;
    Ok(())
}

fn run_loop() {
    // SAFETY: plain Win32 calls on this thread; the hook callback is a valid `extern "system"` fn
    // and the hook/timer belong to this thread, which pumps messages below.
    unsafe {
        let fg_hook = SetWinEventHook(
            EVENT_SYSTEM_FOREGROUND,
            EVENT_SYSTEM_FOREGROUND,
            None,
            Some(on_win_event),
            0,
            0,
            WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS,
        );
        if fg_hook.is_invalid() {
            log::warn!("game window: foreground hook failed; falling back to polling only");
        }
        if SetTimer(None, 0, POLL_MS, None) == 0 {
            log::error!("game window: SetTimer failed; start/exit detection disabled");
        }
        refresh(None);
        let mut msg = MSG::default();
        // 0 = WM_QUIT, -1 = error: both end the loop (never spin on an error).
        while GetMessageW(&mut msg, None, 0, 0).0 > 0 {
            if msg.message == WM_TIMER {
                refresh(None);
            }
        }
    }
}

unsafe extern "system" fn on_win_event(
    _hook: HWINEVENTHOOK,
    event: u32,
    hwnd: HWND,
    id_object: i32,
    id_child: i32,
    _thread: u32,
    _time: u32,
) {
    if event == EVENT_SYSTEM_FOREGROUND {
        refresh(Some(hwnd));
    } else if event == EVENT_OBJECT_LOCATIONCHANGE
        && id_object == OBJID_WINDOW.0
        && id_child == CHILDID_SELF as i32
    {
        // try_borrow: a panic here would cross the FFI boundary and abort the app.
        let is_game = CTX.with(|c| {
            c.try_borrow().is_ok_and(|c| {
                c.as_ref()
                    .and_then(|c| c.found.as_ref())
                    .is_some_and(|f| f.hwnd == hwnd)
            })
        });
        if is_game {
            refresh(None);
        }
    }
}

/// Re-resolves the game window (cheap when already known) and publishes the snapshot if it changed.
/// `candidate`: a window that just became foreground, checked first so a launch is detected at once.
fn refresh(candidate: Option<HWND>) {
    // try_borrow_mut: skip a re-entrant call (hooks run on this thread) instead of panicking
    // across FFI; the 1 s poll catches up.
    CTX.with(|cell| {
        let Ok(mut slot) = cell.try_borrow_mut() else {
            return;
        };
        let Some(ctx) = slot.as_mut() else { return };
        // SAFETY: IsWindow accepts any handle value.
        if ctx
            .found
            .as_ref()
            .is_some_and(|f| !unsafe { IsWindow(Some(f.hwnd)) }.as_bool())
        {
            drop_found(ctx);
        }
        if ctx.found.is_none() {
            let fake = ctx.fake_exe.as_deref();
            let hit = candidate
                .and_then(|h| match_window(h, fake))
                .or_else(|| find_game(fake));
            if let Some((hwnd, game, exe_path)) = hit {
                let location_hook = hook_location(hwnd);
                if location_hook.is_invalid() {
                    log::warn!("game window: location hook failed; moves update via 1 s poll");
                }
                ctx.found = Some(Found {
                    hwnd,
                    game,
                    exe_path,
                    location_hook,
                });
            }
        }
        let snapshot = ctx
            .found
            .as_ref()
            .map_or(GameWindow::NOT_RUNNING, snapshot_of);
        publish(&ctx.app, &mut ctx.detector, &ctx.shared, snapshot);
    });
}

fn drop_found(ctx: &mut Ctx) {
    if let Some(f) = ctx.found.take()
        && !f.location_hook.is_invalid()
    {
        // SAFETY: the hook was created by this thread and is unhooked once.
        let _ = unsafe { UnhookWinEvent(f.location_hook) };
    }
}

/// Location changes are filtered to the game's process; the callback also checks the hwnd.
fn hook_location(hwnd: HWND) -> HWINEVENTHOOK {
    let mut pid = 0u32;
    // SAFETY: hwnd is a live window handle and pid outlives the call; see run_loop for the hook.
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        SetWinEventHook(
            EVENT_OBJECT_LOCATIONCHANGE,
            EVENT_OBJECT_LOCATIONCHANGE,
            None,
            Some(on_win_event),
            pid,
            0,
            WINEVENT_OUTOFCONTEXT,
        )
    }
}

fn snapshot_of(f: &Found) -> GameWindow {
    // SAFETY: read-only queries on a window handle; they fail gracefully if it just closed.
    let (focused, minimized) =
        unsafe { (GetForegroundWindow() == f.hwnd, IsIconic(f.hwnd).as_bool()) };
    GameWindow {
        state: if focused && !minimized {
            GameWindowStatus::Focused
        } else {
            GameWindowStatus::Background
        },
        game: Some(f.game),
        client_rect: if minimized { None } else { client_rect(f.hwnd) },
        exe_path: Some(f.exe_path.clone()),
    }
}

fn client_rect(hwnd: HWND) -> Option<ClientRect> {
    let mut rect = RECT::default();
    let mut origin = POINT::default();
    // SAFETY: out-pointers are valid locals.
    unsafe {
        GetClientRect(hwnd, &mut rect).ok()?;
        if !ClientToScreen(hwnd, &mut origin).as_bool() {
            return None;
        }
    }
    Some(ClientRect {
        x: origin.x,
        y: origin.y,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
    })
}
