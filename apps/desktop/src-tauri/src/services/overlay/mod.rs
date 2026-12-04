//! The single transparent overlay window.
//! Follows the game's client rect, is visible only while the game (or the overlay itself) is
//! focused, and captures the mouse only over widget hit-regions (30 Hz cursor loop, parked
//! while hidden). All window placement runs on the main thread (`schedule`), so no lock is held
//! while a window call waits for the event loop.

mod clicks;
mod layout;
#[cfg(windows)]
mod win32;

use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread::Thread;

use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use tauri_specta::Event;

pub use clicks::set_watch as watch_clicks;
pub use layout::HitRegion;

use super::OVERLAY_WINDOW;
use super::game_window::GameWindowTracker;
use crate::error::{AppError, AppResult};
use crate::events::{GameWindow, OverlayVisibility};
use crate::types::ClientRect;

#[derive(Default)]
struct Shared {
    shown: Mutex<Option<ClientRect>>,
    regions: Mutex<Vec<HitRegion>>,
    /// Bumped on every placement so the cursor loop re-applies click-through after tao restyles.
    epoch: AtomicU32,
    hwnd: AtomicIsize,
}

/// Managed state (`app.manage`).
pub struct OverlayHost {
    /// User toggle (hotkey / command). The overlay still hides when the game isn't focused.
    enabled: AtomicBool,
    shared: Arc<Shared>,
    cursor: OnceLock<Thread>,
}

impl Default for OverlayHost {
    fn default() -> Self {
        Self {
            enabled: AtomicBool::new(true),
            shared: Arc::default(),
            cursor: OnceLock::new(),
        }
    }
}

impl OverlayHost {
    /// Starts the cursor loop thread (lives for the whole app). Call once from `setup`.
    pub fn start(&self) -> AppResult<()> {
        #[cfg(windows)]
        {
            let shared = Arc::clone(&self.shared);
            let handle = std::thread::Builder::new()
                .name("overlay-cursor".into())
                .spawn(move || cursor_loop(&shared))?;
            let _ = self.cursor.set(handle.thread().clone());
        }
        Ok(())
    }

    fn wake_cursor(&self) {
        if let Some(t) = self.cursor.get() {
            t.unpark();
        }
    }
}

fn window(app: &AppHandle) -> AppResult<WebviewWindow> {
    app.get_webview_window(OVERLAY_WINDOW)
        .ok_or_else(|| AppError::WindowNotFound(OVERLAY_WINDOW.into()))
}

/// Re-evaluates visibility + placement on the main thread. `force` re-applies the rect even if
/// it didn't change (after a DPI change tao may have resized the window).
pub fn schedule(app: &AppHandle, force: bool) {
    let handle = app.clone();
    let queued = app.run_on_main_thread(move || {
        if let Err(e) = apply(&handle, force) {
            log::warn!("overlay: {e}");
        }
    });
    if let Err(e) = queued {
        log::warn!("overlay: schedule failed: {e}");
    }
}

pub fn set_enabled(app: &AppHandle, enabled: bool) -> AppResult<()> {
    app.state::<OverlayHost>()
        .enabled
        .store(enabled, Ordering::SeqCst);
    schedule(app, false);
    Ok(())
}

/// Flips the user toggle and returns the new value.
pub fn toggle(app: &AppHandle) -> AppResult<bool> {
    let enabled = !app
        .state::<OverlayHost>()
        .enabled
        .fetch_xor(true, Ordering::SeqCst);
    schedule(app, false);
    Ok(enabled)
}

pub fn set_hit_regions(app: &AppHandle, regions: Vec<HitRegion>) -> AppResult<()> {
    let host = app.state::<OverlayHost>();
    let regions = layout::sanitize(regions);
    let mut current = host.shared.regions.lock().expect("overlay lock poisoned");
    if current.len() != regions.len() {
        log::info!("overlay: {} hit-region(s)", regions.len());
    }
    *current = regions;
    Ok(())
}

/// Is the foreground window the game or the overlay? Checked live, so the order in which the
/// tracker event and the overlay focus event arrive doesn't cause flicker.
fn foreground_ok(w: &WebviewWindow, game: &GameWindow) -> bool {
    #[cfg(windows)]
    {
        let _ = game;
        let fg = win32::foreground();
        let overlay = w.hwnd().map(|h| h.0 as isize).unwrap_or(0);
        fg != 0 && (fg == overlay || super::game_window::is_game_hwnd(fg))
    }
    #[cfg(not(windows))]
    {
        let _ = w;
        game.state == crate::events::GameWindowStatus::Focused
    }
}

/// Live check used by the hotkey service: is the game or the overlay in front right now?
pub fn game_or_overlay_foreground(app: &AppHandle) -> bool {
    let Some(tracker) = app.try_state::<GameWindowTracker>() else {
        return false;
    };
    window(app).is_ok_and(|w| foreground_ok(&w, &tracker.current()))
}

/// The overlay's HWND once it has been shown (0 before that or off Windows). Lock-free, so any
/// thread may ask without a round trip to the main thread.
pub fn overlay_hwnd(app: &AppHandle) -> isize {
    app.try_state::<OverlayHost>()
        .map_or(0, |host| host.shared.hwnd.load(Ordering::SeqCst))
}

fn apply(app: &AppHandle, force: bool) -> AppResult<()> {
    let (Some(host), Some(tracker)) = (
        app.try_state::<OverlayHost>(),
        app.try_state::<GameWindowTracker>(),
    ) else {
        return Ok(());
    };
    let game = tracker.current();
    let w = window(app)?;
    let target = layout::target_rect(
        host.enabled.load(Ordering::SeqCst),
        &game,
        foreground_ok(&w, &game),
    );
    let prev = std::mem::replace(
        &mut *host.shared.shown.lock().expect("overlay lock poisoned"),
        target,
    );
    if prev == target && !force {
        return Ok(());
    }
    let applied = match target {
        Some(rect) => place(&host, &w, rect, prev.is_none()),
        None => w.hide().map_err(Into::into),
    };
    if let Err(e) = applied {
        // Forget the failed placement so the next event retries instead of early-returning.
        *host.shared.shown.lock().expect("overlay lock poisoned") = prev;
        return Err(e);
    }
    if prev.is_some() != target.is_some()
        && let Err(e) = (OverlayVisibility {
            visible: target.is_some(),
        })
        .emit(app)
    {
        log::warn!("overlay: emit failed: {e}");
    }
    Ok(())
}

fn place(host: &OverlayHost, w: &WebviewWindow, rect: ClientRect, show: bool) -> AppResult<()> {
    w.set_position(PhysicalPosition::new(rect.x, rect.y))?;
    w.set_size(PhysicalSize::new(rect.width as u32, rect.height as u32))?;
    if show {
        #[cfg(windows)]
        let before = win32::foreground();
        // Tao's view stays "click-through"; the cursor loop overrides it per region.
        w.set_ignore_cursor_events(true)?;
        w.show()?;
        w.set_always_on_top(true)?;
        #[cfg(windows)]
        {
            let overlay = w.hwnd().map(|h| h.0 as isize).unwrap_or_else(|e| {
                log::warn!("overlay: no hwnd, widgets won't capture the mouse: {e}");
                0
            });
            host.shared.hwnd.store(overlay, Ordering::SeqCst);
            win32::restore_foreground(before, overlay);
        }
    }
    host.shared.epoch.fetch_add(1, Ordering::SeqCst);
    host.wake_cursor();
    Ok(())
}

/// ~30 Hz while shown: capture the mouse inside a hit-region, pass it through outside, and hand
/// focus back to the game once the overlay has it and the cursor left the widgets.
#[cfg(windows)]
fn cursor_loop(shared: &Shared) {
    const TICK: std::time::Duration = std::time::Duration::from_millis(33);
    let mut last: Option<(u32, bool)> = None;
    // The last window in front that wasn't the overlay; 0 once focus was handed back to it.
    let mut before: isize = 0;
    loop {
        let shown = *shared.shown.lock().expect("overlay lock poisoned");
        let Some(origin) = shown else {
            last = None;
            before = 0;
            std::thread::park();
            continue;
        };
        let inside = win32::cursor_pos().is_some_and(|(x, y)| {
            let regions = shared.regions.lock().expect("overlay lock poisoned");
            layout::hits(&origin, &regions, x, y)
        });
        let state = (shared.epoch.load(Ordering::SeqCst), inside);
        let hwnd = shared.hwnd.load(Ordering::SeqCst);
        if last != Some(state) && hwnd != 0 {
            win32::set_click_through(hwnd, !inside);
            last = Some(state);
        }
        let fg = win32::foreground();
        if fg != 0 && fg != hwnd {
            before = fg;
        } else if before != 0 && layout::returns_focus(fg, hwnd, inside, win32::mouse_button_down())
        {
            // Only ever the game, and one try per time the overlay took focus.
            if super::game_window::is_game_hwnd(before) {
                win32::restore_foreground(before, hwnd);
            }
            before = 0;
        }
        std::thread::sleep(TICK);
    }
}
