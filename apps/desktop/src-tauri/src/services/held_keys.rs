//! Which hotkey keys are still physically held. The hotkey service records a press when a
//! hotkey fires and clears it when the shortcut plugin reports the key up. Input that releases
//! the hotkey's modifiers (copy, chat) waits for this first: with the modifiers up, the held
//! key's auto-repeat no longer matches the hotkey and reaches the game as a plain key (with WASD
//! movement, D walks the character).

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

/// A press older than this counts as released, so a lost release event never blocks input.
pub const STALE_AFTER: Duration = Duration::from_secs(2);
/// Longest wait for the key to come up; input then goes on as before. A tap takes ~100 ms.
pub const RELEASE_TIMEOUT: Duration = Duration::from_millis(500);
pub const POLL_INTERVAL: Duration = Duration::from_millis(10);

/// Shortcut id → when it was pressed.
#[derive(Default)]
pub struct HeldKeys(Mutex<HashMap<u32, Instant>>);

impl HeldKeys {
    pub fn pressed(&self, id: u32, at: Instant) {
        self.lock().insert(id, at);
    }

    pub fn released(&self, id: u32) {
        self.lock().remove(&id);
    }

    /// Forgets keys whose binding is gone (their release may never be reported).
    pub fn retain(&self, mut keep: impl FnMut(u32) -> bool) {
        self.lock().retain(|id, _| keep(*id));
    }

    /// True while a key pressed less than `STALE_AFTER` before `now` is still down.
    pub fn any_held(&self, now: Instant) -> bool {
        self.lock()
            .values()
            .any(|at| now.saturating_duration_since(*at) < STALE_AFTER)
    }

    /// The map stays consistent even if a holder panicked.
    fn lock(&self) -> MutexGuard<'_, HashMap<u32, Instant>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Polls `held` until it turns false or `timeout` has passed. True if the key came up in time.
pub fn wait_until_released(
    timeout: Duration,
    interval: Duration,
    mut held: impl FnMut() -> bool,
) -> bool {
    let start = Instant::now();
    while held() {
        if start.elapsed() >= timeout {
            return false;
        }
        std::thread::sleep(interval);
    }
    true
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    const TICK: Duration = Duration::from_millis(1);

    #[test]
    fn a_press_is_held_until_its_release() {
        let keys = HeldKeys::default();
        let now = Instant::now();
        assert!(!keys.any_held(now));
        keys.pressed(7, now);
        keys.pressed(9, now);
        assert!(keys.any_held(now));
        keys.released(7);
        assert!(keys.any_held(now));
        keys.released(9);
        assert!(!keys.any_held(now));
        // A release without a press is harmless.
        keys.released(3);
        assert!(!keys.any_held(now));
    }

    #[test]
    fn removed_bindings_are_forgotten() {
        let keys = HeldKeys::default();
        let now = Instant::now();
        keys.pressed(7, now);
        keys.pressed(9, now);
        keys.retain(|id| id == 9);
        keys.released(9);
        assert!(!keys.any_held(now));
    }

    #[test]
    fn a_stale_press_no_longer_counts() {
        let keys = HeldKeys::default();
        let pressed = Instant::now();
        keys.pressed(7, pressed);
        assert!(keys.any_held(pressed + STALE_AFTER - TICK));
        assert!(!keys.any_held(pressed + STALE_AFTER));
    }

    #[test]
    fn returns_at_once_when_nothing_is_held() {
        let polls = Cell::new(0u32);
        let released = wait_until_released(RELEASE_TIMEOUT, TICK, || {
            polls.set(polls.get() + 1);
            false
        });
        assert!(released);
        assert_eq!(polls.get(), 1);
    }

    #[test]
    fn returns_once_the_key_comes_up() {
        let polls = Cell::new(0u32);
        let released = wait_until_released(RELEASE_TIMEOUT, TICK, || {
            polls.set(polls.get() + 1);
            polls.get() < 4
        });
        assert!(released);
        assert_eq!(polls.get(), 4);
    }

    #[test]
    fn gives_up_at_the_timeout() {
        let start = Instant::now();
        let released = wait_until_released(Duration::from_millis(20), TICK, || true);
        assert!(!released);
        assert!(start.elapsed() >= Duration::from_millis(20));
    }
}
