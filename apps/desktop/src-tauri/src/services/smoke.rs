//! Startup smoke run (`UBEREXILE_SMOKE=1`, driven by `scripts/smoke.mjs` locally and in CI).
//!
//! The app boots as usual, under its own identifier so it never reads or writes the player's
//! data. Once both windows report that they booted, it waits a moment (late panics still count),
//! logs `smoke: ready` and exits 0. Anything else exits non-zero: a panic on any thread, a window
//! crash, a failed boot service, or no ready signal in time. Off unless the variable is set.

use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use super::{MAIN_WINDOW, OVERLAY_WINDOW};

/// Exit codes `scripts/smoke.mjs` explains.
const EXIT_PANIC: i32 = 101;
const EXIT_CRASH: i32 = 102;
const EXIT_BOOT_FAILED: i32 = 103;
const EXIT_NO_READY: i32 = 104;

/// Below the script's own timeout (90 s), so the log says why.
const READY_TIMEOUT: Duration = Duration::from_secs(75);
/// After both windows are ready: services started at boot get to run (and panic) for a while.
const SETTLE: Duration = Duration::from_secs(3);

pub fn enabled() -> bool {
    static ON: OnceLock<bool> = OnceLock::new();
    *ON.get_or_init(|| std::env::var("UBEREXILE_SMOKE").is_ok_and(|v| v == "1"))
}

/// Smoke runs get their own app data, log and webview folders and their own single-instance
/// lock: everything Tauri keys on the identifier.
pub fn isolate<R: tauri::Runtime>(context: &mut tauri::Context<R>) {
    let config = context.config_mut();
    config.identifier = format!("{}.smoke", config.identifier);
}

/// Starts the ready timeout. Call once at startup.
pub fn start_watchdog() {
    std::thread::Builder::new()
        .name("smoke-watchdog".into())
        .spawn(|| {
            std::thread::sleep(READY_TIMEOUT);
            fail(EXIT_NO_READY, "no ready signal from both windows in time");
        })
        .expect("smoke watchdog thread");
}

/// From the panic hook, after the panic is logged.
pub fn on_panic() {
    if enabled() {
        fail(EXIT_PANIC, "panic");
    }
}

/// A window reported a crash (an uncaught error, or a page or widget that broke).
pub fn on_crash(window: &str) {
    if enabled() {
        fail(EXIT_CRASH, &format!("the {window} window crashed"));
    }
}

/// A window finished booting. `failed`: the boot services that failed (main window only).
pub fn window_ready(window: &str, failed: &[String]) {
    if !enabled() {
        return;
    }
    if !failed.is_empty() {
        fail(
            EXIT_BOOT_FAILED,
            &format!("boot services failed: {}", failed.join(", ")),
        );
    }
    static READY: Mutex<Option<HashSet<String>>> = Mutex::new(None);
    static SETTLING: AtomicBool = AtomicBool::new(false);
    log::info!(target: "smoke", "{window} window ready");
    let all_ready = {
        let mut guard = READY.lock().unwrap_or_else(|e| e.into_inner());
        let ready = guard.get_or_insert_with(HashSet::new);
        ready.insert(window.to_owned());
        ready.contains(MAIN_WINDOW) && ready.contains(OVERLAY_WINDOW)
    };
    // Once: a window that reloads reports again.
    if all_ready && !SETTLING.swap(true, Ordering::SeqCst) {
        std::thread::spawn(|| {
            std::thread::sleep(SETTLE);
            log::info!(target: "smoke", "smoke: ready");
            log::logger().flush();
            std::process::exit(0);
        });
    }
}

fn fail(code: i32, why: &str) {
    log::error!(target: "smoke", "smoke: failed: {why}");
    log::logger().flush();
    std::process::exit(code);
}
