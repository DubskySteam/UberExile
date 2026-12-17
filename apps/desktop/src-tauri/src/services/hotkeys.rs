//! Global hotkeys. TS resolves bindings and runs actions; this service only decides
//! WHEN keys are registered. RegisterHotKey swallows a key system-wide, so keys are registered
//! only while the game or the overlay is the foreground window, and every press is re-checked
//! against the live foreground window before `HotkeyPressed` is emitted. Focus is tracked here,
//! not in TS, because a hidden main webview gets its events late (throttled).
//!
//! The plugin's register/unregister block until the main thread ran them, so they only run on
//! the `hotkeys` worker thread (never on the main thread or the game tracker thread).

use std::collections::{HashMap, HashSet};
use std::str::FromStr;
use std::sync::{Arc, Mutex, OnceLock};
use std::thread::Thread;
use std::time::Instant;

use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutEvent, ShortcutState};
use tauri_specta::Event;

use crate::error::{AppError, AppResult};
use crate::events::{HotkeyPressed, HotkeyReleased};
use crate::services::held_keys::HeldKeys;

#[derive(Default)]
struct Shared {
    /// Shortcut id → (shortcut, accelerator as TS sent it). Replaced by `set_bindings`.
    wanted: Mutex<HashMap<u32, (Shortcut, String)>>,
    /// Bound keys that are down right now (input waits for them before releasing modifiers).
    held: HeldKeys,
}

/// Managed state (`app.manage`).
#[derive(Default)]
pub struct HotkeyHost {
    shared: Arc<Shared>,
    worker: OnceLock<Thread>,
}

impl HotkeyHost {
    /// Starts the worker thread (lives for the whole app). Call once from `setup`.
    pub fn start(&self, app: AppHandle) -> AppResult<()> {
        let shared = Arc::clone(&self.shared);
        let handle = std::thread::Builder::new()
            .name("hotkeys".into())
            .spawn(move || worker(&app, &shared))?;
        let _ = self.worker.set(handle.thread().clone());
        Ok(())
    }
}

/// Re-evaluates registrations soon (focus or bindings changed). Cheap; safe from any thread.
pub fn wake(app: &AppHandle) {
    if let Some(t) = app
        .try_state::<HotkeyHost>()
        .and_then(|h| h.worker.get().cloned())
    {
        t.unpark();
    }
}

/// Replaces the bindings. Returns the accelerators that could not be parsed (not registered).
pub fn set_bindings(app: &AppHandle, accelerators: Vec<String>) -> AppResult<Vec<String>> {
    let mut wanted = HashMap::new();
    let mut rejected = Vec::new();
    for acc in accelerators {
        match Shortcut::from_str(&acc) {
            Ok(s) => match wanted.get(&s.id()) {
                // TS sends one accelerator per normalised key, so this is a TS-side bug.
                Some((_, first)) => log::warn!("hotkeys: {acc:?} duplicates {first:?}, ignored"),
                None => {
                    wanted.insert(s.id(), (s, acc));
                }
            },
            Err(e) => {
                log::warn!("hotkeys: invalid accelerator {acc:?}: {e}");
                rejected.push(acc);
            }
        }
    }
    let host = app
        .try_state::<HotkeyHost>()
        .ok_or_else(|| AppError::Tauri("hotkeys are not ready yet".into()))?;
    host.shared.held.retain(|id| wanted.contains_key(&id));
    *lock(&host.shared.wanted) = wanted;
    wake(app);
    Ok(rejected)
}

/// True while the key of a bound hotkey is still physically down (pressed in the last 2 s).
pub fn key_held(app: &AppHandle) -> bool {
    app.try_state::<HotkeyHost>()
        .is_some_and(|h| h.shared.held.any_held(Instant::now()))
}

/// The map stays consistent even if a holder panicked, so recover instead of killing the worker.
fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

/// Global handler of the shortcut plugin (also sees shortcuts registered from JS; ignores them).
pub fn on_shortcut(app: &AppHandle, shortcut: &Shortcut, event: ShortcutEvent) {
    let Some(host) = app.try_state::<HotkeyHost>() else {
        return;
    };
    // Before the bindings check: a key may come up after its binding was removed.
    if event.state == ShortcutState::Released {
        host.shared.held.released(shortcut.id());
    }
    let accelerator = {
        let wanted = lock(&host.shared.wanted);
        match wanted.get(&shortcut.id()) {
            Some((_, acc)) => acc.clone(),
            None => return,
        }
    };
    if event.state == ShortcutState::Pressed {
        host.shared.held.pressed(shortcut.id(), Instant::now());
    }
    // A release is never dropped: whatever is in front now, the hold that began in game ends.
    if event.state == ShortcutState::Released {
        if let Err(e) = (HotkeyReleased { accelerator }).emit(app) {
            log::warn!("hotkeys: emit failed: {e}");
        }
        return;
    }
    // Registration lags focus changes slightly: drop presses meant for another app.
    if !crate::services::overlay::game_or_overlay_foreground(app) {
        log::info!("hotkeys: dropped {accelerator}, game not in front");
        wake(app);
        return;
    }
    if let Err(e) = (HotkeyPressed { accelerator }).emit(app) {
        log::warn!("hotkeys: emit failed: {e}");
    }
}

fn worker(app: &AppHandle, shared: &Shared) {
    let mut registered: HashMap<u32, Shortcut> = HashMap::new();
    loop {
        let active = crate::services::overlay::game_or_overlay_foreground(app);
        let wanted: HashMap<u32, Shortcut> = lock(&shared.wanted)
            .iter()
            .map(|(id, (s, _))| (*id, *s))
            .collect();
        let current: HashSet<u32> = registered.keys().copied().collect();
        let want: HashSet<u32> = wanted.keys().copied().collect();
        let (remove, add) = plan(&want, &current, active);

        let gs = app.global_shortcut();
        for id in remove {
            let Some(&s) = registered.get(&id) else {
                continue;
            };
            match gs.unregister(s) {
                Ok(()) => {
                    log::info!("hotkeys: unregistered {s}");
                    registered.remove(&id);
                }
                // Still registered (and swallowing the key): keep it so the next wake retries.
                Err(e) => log::warn!("hotkeys: unregister {s} failed: {e}"),
            }
        }
        for id in add {
            let s = wanted[&id];
            match gs.register(s) {
                Ok(()) => {
                    log::info!("hotkeys: registered {s}");
                    registered.insert(id, s);
                }
                // Usually another app owns the key. Retried on the next wake (focus or
                // bindings change), not on a timer.
                Err(e) => log::warn!("hotkeys: register {s} failed: {e}"),
            }
        }
        std::thread::park();
    }
}

/// Pure: which ids to unregister and register. Inactive → nothing stays registered.
fn plan(wanted: &HashSet<u32>, registered: &HashSet<u32>, active: bool) -> (Vec<u32>, Vec<u32>) {
    let empty = HashSet::new();
    let target = if active { wanted } else { &empty };
    let mut remove: Vec<u32> = registered.difference(target).copied().collect();
    let mut add: Vec<u32> = target.difference(registered).copied().collect();
    remove.sort_unstable();
    add.sort_unstable();
    (remove, add)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn set(ids: &[u32]) -> HashSet<u32> {
        ids.iter().copied().collect()
    }

    #[test]
    fn registers_wanted_only_while_active() {
        assert_eq!(plan(&set(&[1, 2]), &set(&[]), true), (vec![], vec![1, 2]));
        assert_eq!(
            plan(&set(&[1, 2]), &set(&[1, 2]), false),
            (vec![1, 2], vec![])
        );
        assert_eq!(plan(&set(&[1]), &set(&[]), false), (vec![], vec![]));
    }

    #[test]
    fn diffs_changed_bindings() {
        assert_eq!(plan(&set(&[1, 3]), &set(&[1, 2]), true), (vec![2], vec![3]));
        assert_eq!(plan(&set(&[1]), &set(&[1]), true), (vec![], vec![]));
    }

    #[test]
    fn same_shortcut_spelled_differently_has_one_id() {
        let a = Shortcut::from_str("CommandOrControl+Shift+Space").unwrap();
        let b = Shortcut::from_str("ctrl+shift+space").unwrap();
        assert_eq!(a.id(), b.id());
        assert!(Shortcut::from_str("Ctrl+").is_err());
    }
}
