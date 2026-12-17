//! Win32 side of the chat sender: find + focus the game, elevation check, SendInput.

use std::time::{Duration, Instant};

use windows::Win32::Foundation::{CloseHandle, E_ACCESSDENIED, HANDLE, HWND};
use windows::Win32::Security::{GetTokenInformation, TOKEN_ELEVATION, TOKEN_QUERY, TokenElevation};
use windows::Win32::System::DataExchange::GetClipboardSequenceNumber;
use windows::Win32::System::Threading::{
    GetCurrentProcess, OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBD_EVENT_FLAGS, KEYBDINPUT,
    KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC_EX, MapVirtualKeyW, SendInput,
    VIRTUAL_KEY, VK_A, VK_C, VK_CONTROL, VK_LCONTROL, VK_LMENU, VK_LSHIFT, VK_LWIN, VK_MENU,
    VK_RCONTROL, VK_RETURN, VK_RMENU, VK_RSHIFT, VK_RWIN, VK_V,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowThreadProcessId, IsIconic, SW_RESTORE, SetForegroundWindow,
    ShowWindow,
};

use super::HeldAfter;
use super::copy::{CopyKeys, Foreground, RELEASE_GAP, classify_foreground, copy_steps};
use crate::error::{AppError, AppResult};
use crate::services::game_window::find_game;

const FOCUS_TIMEOUT: Duration = Duration::from_millis(500);
/// Lets the game process the focus change before the first key.
const FOCUS_SETTLE: Duration = Duration::from_millis(50);
/// The game polls input once per frame; gaps keep the steps in separate frames.
const STEP_GAP: Duration = Duration::from_millis(25);

pub struct Target {
    hwnd: HWND,
    pid: u32,
}

/// Finds the game and makes sure our input won't be silently dropped by UIPI.
pub fn prepare(fake_exe: Option<&str>) -> AppResult<Target> {
    let (hwnd, _, _) = find_game(fake_exe)
        .ok_or_else(|| AppError::GameUnavailable("the game is not running".into()))?;
    let pid = window_pid(hwnd);
    if !current_process_token().is_some_and(|t| is_elevated(&t)) {
        let elevated = match process_token(pid) {
            Ok(token) => is_elevated(&token),
            // Access denied on the token is the usual sign of an elevated process.
            Err(e) if e.code() == E_ACCESSDENIED => true,
            Err(e) => {
                return Err(AppError::GameUnavailable(format!(
                    "could not inspect the game process: {e}"
                )));
            }
        };
        if elevated {
            return Err(AppError::GameElevated(
                "The game runs as administrator, so Windows blocks input to it. Run UberExile as administrator too, or start the game normally".into(),
            ));
        }
    }
    Ok(Target { hwnd, pid })
}

fn window_pid(hwnd: HWND) -> u32 {
    let mut pid = 0u32;
    // SAFETY: pid is a valid out-pointer; a stale handle just leaves it 0.
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    pid
}

/// Focuses the game, then Enter → Ctrl+A → Ctrl+V → Enter. The text must already be in the clipboard.
/// Held modifiers go up first and come back down only for `HeldAfter::PressAgain`.
pub fn focus_and_paste(target: &Target, after: HeldAfter) -> AppResult<()> {
    focus(target.hwnd)?;
    let held = held_modifiers();
    send(&modifiers(&held, true))?;
    send(&[key(VK_RETURN, false), key(VK_RETURN, true)])?;
    std::thread::sleep(STEP_GAP);
    send(&chord(VK_A))?;
    std::thread::sleep(STEP_GAP);
    send(&chord(VK_V))?;
    std::thread::sleep(STEP_GAP);
    let mut done = vec![key(VK_RETURN, false), key(VK_RETURN, true)];
    if after == HeldAfter::PressAgain {
        done.extend(modifiers(&held, false));
    }
    send(&done)
}

/// What is in front right now: the game (any window of its process), our overlay, or other.
pub fn foreground(target: &Target, overlay: isize) -> Foreground {
    // SAFETY: GetForegroundWindow has no preconditions.
    let fg = unsafe { GetForegroundWindow() };
    let pid = if fg.is_invalid() { 0 } else { window_pid(fg) };
    classify_foreground(fg.0 as isize, pid, target.pid, overlay)
}

/// Brings the game back to the front (only ever the game) and waits until it is.
pub fn focus_game(target: &Target) -> AppResult<()> {
    focus(target.hwnd)
}

/// Ctrl+C, or Ctrl+Alt+C for the advanced description. The game must already be focused.
pub fn press_copy(advanced: bool, after: HeldAfter) -> AppResult<()> {
    let keys = CopyKeys {
        ctrl: VK_CONTROL,
        alt: VK_MENU,
        c: VK_C,
    };
    let batches = copy_steps(&held_modifiers(), keys, advanced, after);
    let inputs = |steps: Vec<(VIRTUAL_KEY, bool)>| -> Vec<INPUT> {
        steps.into_iter().map(|(vk, up)| key(vk, up)).collect()
    };
    let pressed = send(&inputs(batches.press));
    std::thread::sleep(RELEASE_GAP);
    // Released even if pressing failed part-way: never leave a modifier down.
    let released = send(&inputs(batches.release));
    if let Err(e) = &released {
        log::warn!("copy item: releasing the copy keys failed: {e}");
    }
    pressed.and(released)
}

pub fn clipboard_sequence() -> u32 {
    // SAFETY: GetClipboardSequenceNumber has no preconditions.
    unsafe { GetClipboardSequenceNumber() }
}

fn focus(hwnd: HWND) -> AppResult<()> {
    // SAFETY: plain window calls on a handle we just found; failures are handled below.
    unsafe {
        if GetForegroundWindow() == hwnd {
            return Ok(());
        }
        if IsIconic(hwnd).as_bool() {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
        let _ = SetForegroundWindow(hwnd);
    }
    let start = Instant::now();
    // SAFETY: GetForegroundWindow has no preconditions.
    while unsafe { GetForegroundWindow() } != hwnd {
        if start.elapsed() > FOCUS_TIMEOUT {
            return Err(AppError::GameUnavailable(
                "could not focus the game window".into(),
            ));
        }
        std::thread::sleep(Duration::from_millis(10));
    }
    std::thread::sleep(FOCUS_SETTLE);
    Ok(())
}

/// Modifiers that are down right now: a hotkey's modifiers may still be held. Input releases
/// them first (else Enter would arrive as e.g. Ctrl+Enter); see `HeldAfter` for the end.
fn held_modifiers() -> Vec<VIRTUAL_KEY> {
    [
        VK_LSHIFT,
        VK_RSHIFT,
        VK_LCONTROL,
        VK_RCONTROL,
        VK_LMENU,
        VK_RMENU,
        VK_LWIN,
        VK_RWIN,
    ]
    .into_iter()
    // SAFETY: GetAsyncKeyState has no preconditions; the high bit means "down".
    .filter(|vk| unsafe { GetAsyncKeyState(i32::from(vk.0)) } < 0)
    .collect()
}

/// All of `keys` up (`up`) or down again.
fn modifiers(keys: &[VIRTUAL_KEY], up: bool) -> Vec<INPUT> {
    keys.iter().map(|&vk| key(vk, up)).collect()
}

fn chord(vk: VIRTUAL_KEY) -> [INPUT; 4] {
    [
        key(VK_CONTROL, false),
        key(vk, false),
        key(vk, true),
        key(VK_CONTROL, true),
    ]
}

/// One key event that looks like the keyboard's: with the key's scan code (and the extended flag
/// for right Ctrl/Alt and Win), for games that track keys by scan code.
fn key(vk: VIRTUAL_KEY, up: bool) -> INPUT {
    // SAFETY: MapVirtualKeyW has no preconditions; an unmapped key yields 0, as before.
    let (scan, extended) =
        split_scan(unsafe { MapVirtualKeyW(u32::from(vk.0), MAPVK_VK_TO_VSC_EX) });
    let mut flags = if extended {
        KEYEVENTF_EXTENDEDKEY
    } else {
        KEYBD_EVENT_FLAGS(0)
    };
    if up {
        flags |= KEYEVENTF_KEYUP;
    }
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: scan,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}

/// Pure: a `MAPVK_VK_TO_VSC_EX` result as (scan code, extended). `0xE0xx` marks an extended key
/// (right Ctrl/Alt, Win): without the flag its release would go to the left key's code.
fn split_scan(scan_ex: u32) -> (u16, bool) {
    ((scan_ex & 0xFF) as u16, scan_ex & 0xFF00 == 0xE000)
}

fn send(inputs: &[INPUT]) -> AppResult<()> {
    if inputs.is_empty() {
        return Ok(());
    }
    // SAFETY: the slice and the struct size describe valid INPUT records.
    let sent = unsafe { SendInput(inputs, std::mem::size_of::<INPUT>() as i32) };
    if sent as usize != inputs.len() {
        return Err(AppError::GameUnavailable(format!(
            "Windows rejected the key input ({}/{} sent)",
            sent,
            inputs.len()
        )));
    }
    Ok(())
}

/// Owns a token handle and closes it on drop.
struct Token(HANDLE);

impl Drop for Token {
    fn drop(&mut self) {
        // SAFETY: the handle came from OpenProcessToken and is closed once.
        let _ = unsafe { CloseHandle(self.0) };
    }
}

fn current_process_token() -> Option<Token> {
    let mut token = HANDLE::default();
    // SAFETY: the pseudo handle needs no closing; `token` is a valid out-pointer.
    unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) }.ok()?;
    Some(Token(token))
}

fn process_token(pid: u32) -> windows::core::Result<Token> {
    // SAFETY: the process handle is closed before returning; `token` is a valid out-pointer.
    unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)?;
        let mut token = HANDLE::default();
        let res = OpenProcessToken(process, TOKEN_QUERY, &mut token);
        let _ = CloseHandle(process);
        res?;
        Ok(Token(token))
    }
}

/// `false` if the token can't be queried.
fn is_elevated(token: &Token) -> bool {
    let mut elevation = TOKEN_ELEVATION::default();
    let mut len = 0u32;
    // SAFETY: buffer pointer and size describe `elevation`; `len` is a valid out-pointer.
    let res = unsafe {
        GetTokenInformation(
            token.0,
            TokenElevation,
            Some(&mut elevation as *mut TOKEN_ELEVATION as *mut _),
            std::mem::size_of::<TOKEN_ELEVATION>() as u32,
            &mut len,
        )
    };
    res.is_ok() && elevation.TokenIsElevated != 0
}

#[cfg(test)]
mod tests {
    use super::split_scan;

    #[test]
    fn extended_keys_keep_their_flag() {
        assert_eq!(split_scan(0x38), (0x38, false)); // left Alt
        assert_eq!(split_scan(0xE038), (0x38, true)); // right Alt
        assert_eq!(split_scan(0xE01D), (0x1D, true)); // right Ctrl
        assert_eq!(split_scan(0), (0, false)); // unmapped
    }
}
