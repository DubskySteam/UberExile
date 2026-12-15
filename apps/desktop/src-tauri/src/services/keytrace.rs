//! Dev builds only, opt-in with `UBEREXILE_KEYTRACE=1`: logs the keyboard events the system
//! sees while the game is in front (`keytrace:` lines in the app log), each marked as physical
//! or injected, to debug keys the game thinks are still held. Never compiled into release
//! builds. Only modifiers and the keys our input sends are named; every other key is logged as
//! `other`, so typed text never reaches the log. The named keys' timing still shows (A, C, F,
//! V and Enter are also letters in chat), so treat a trace as private and don't share it as is.

use std::sync::OnceLock;
use std::sync::mpsc::{Sender, channel};

use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetForegroundWindow, GetMessageW, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_EXTENDED,
    LLKHF_INJECTED, LLKHF_UP, MSG, SetWindowsHookExW, WH_KEYBOARD_LL,
};

pub const ENV: &str = "UBEREXILE_KEYTRACE";

#[derive(Clone, Copy)]
struct KeyEvent {
    vk: u32,
    scan: u32,
    flags: u32,
    /// System tick of the event, ms.
    time: u32,
    /// The foreground window when the event happened (not when it is logged).
    foreground: isize,
}

static EVENTS: OnceLock<Sender<KeyEvent>> = OnceLock::new();

/// Starts the hook thread and the logger thread when `UBEREXILE_KEYTRACE=1`.
pub fn start_if_enabled() {
    if std::env::var(ENV).as_deref() != Ok("1") {
        return;
    }
    let (tx, rx) = channel::<KeyEvent>();
    if EVENTS.set(tx).is_err() {
        return;
    }
    let logger = std::thread::Builder::new()
        .name("keytrace-log".into())
        .spawn(move || {
            let mut last: Option<u32> = None;
            for e in rx {
                if !super::game_window::is_game_hwnd(e.foreground) {
                    continue;
                }
                let dt = last.map_or(0, |t| e.time.wrapping_sub(t));
                last = Some(e.time);
                log::info!("keytrace: {}", describe(e, dt));
            }
        });
    let hook = std::thread::Builder::new()
        .name("keytrace-hook".into())
        .spawn(run_hook);
    match (logger, hook) {
        (Ok(_), Ok(_)) => log::warn!("keytrace: on (dev build, {ENV}=1)"),
        _ => log::warn!("keytrace: could not start its threads"),
    }
}

fn run_hook() {
    // SAFETY: a low-level hook needs no module handle; `hook_proc` lives for the whole program.
    let hook = unsafe { SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), None, 0) };
    if let Err(e) = hook {
        log::warn!("keytrace: hook failed: {e}");
        return;
    }
    // A low-level hook only runs while its thread pumps messages.
    let mut msg = MSG::default();
    // SAFETY: `msg` is a valid out-pointer; the loop ends when the thread's queue quits.
    while unsafe { GetMessageW(&mut msg, None, 0, 0) }.as_bool() {}
}

/// Must return fast (Windows drops slow low-level hooks): copy the event out and pass it on.
unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        // SAFETY: for HC_ACTION, lparam points to a KBDLLHOOKSTRUCT for the call's duration.
        let k = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
        if let Some(tx) = EVENTS.get() {
            let _ = tx.send(KeyEvent {
                vk: k.vkCode,
                scan: k.scanCode,
                flags: k.flags.0,
                time: k.time,
                // SAFETY: GetForegroundWindow has no preconditions and returns at once.
                foreground: unsafe { GetForegroundWindow() }.0 as isize,
            });
        }
    }
    // SAFETY: passes the event on unchanged; the trace never blocks or alters input.
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

/// Pure: one log line, e.g. `+12ms LAlt up INJECTED scan=0x0`.
fn describe(e: KeyEvent, dt: u32) -> String {
    let up = if e.flags & LLKHF_UP.0 != 0 {
        "up"
    } else {
        "down"
    };
    let src = if e.flags & LLKHF_INJECTED.0 != 0 {
        "INJECTED"
    } else {
        "physical"
    };
    let ext = if e.flags & LLKHF_EXTENDED.0 != 0 {
        " ext"
    } else {
        ""
    };
    let name = key_name(e.vk);
    // Other keys: no code and no scan code, so text can't be rebuilt from the log.
    let scan = if name == "other" {
        String::new()
    } else {
        format!(" scan={:#x}{ext}", e.scan)
    };
    format!("+{dt}ms {name} {up} {src}{scan}")
}

fn key_name(vk: u32) -> &'static str {
    match vk {
        0x10 => "Shift",
        0x11 => "Ctrl",
        0x12 => "Alt",
        0xA0 => "LShift",
        0xA1 => "RShift",
        0xA2 => "LCtrl",
        0xA3 => "RCtrl",
        0xA4 => "LAlt",
        0xA5 => "RAlt",
        0x5B => "LWin",
        0x5C => "RWin",
        0x41 => "A",
        0x43 => "C",
        0x46 => "F",
        0x56 => "V",
        0x0D => "Enter",
        0x1B => "Esc",
        _ => "other",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ev(vk: u32, flags: u32) -> KeyEvent {
        KeyEvent {
            vk,
            scan: 0x38,
            flags,
            time: 0,
            foreground: 0,
        }
    }

    #[test]
    fn names_modifiers_and_marks_injected_releases() {
        let line = describe(ev(0xA4, LLKHF_UP.0 | LLKHF_INJECTED.0), 12);
        assert_eq!(line, "+12ms LAlt up INJECTED scan=0x38");
        assert_eq!(describe(ev(0x46, 0), 0), "+0ms F down physical scan=0x38");
    }

    #[test]
    fn other_keys_carry_no_code() {
        assert_eq!(describe(ev(0x4B, 0), 3), "+3ms other down physical");
    }
}
