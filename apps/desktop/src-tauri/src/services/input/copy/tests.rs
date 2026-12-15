use std::cell::Cell;

use super::*;

const TICK: Duration = Duration::from_millis(1);
const KEYS: CopyKeys<&str> = CopyKeys {
    ctrl: "ctrl",
    alt: "alt",
    c: "c",
};

#[test]
fn copy_without_held_modifiers_is_the_plain_chord_released_later() {
    assert_eq!(
        copy_steps(&[], KEYS, false, HeldAfter::Release),
        CopyBatches {
            press: vec![("ctrl", false), ("c", false), ("c", true)],
            release: vec![("ctrl", true)],
        }
    );
}

#[test]
fn held_modifiers_stay_up_once_the_hotkey_key_is_up() {
    // Alt+F tapped, Alt still down when read: pressing it again could come after the
    // user's own release and leave Alt held in the game (the tooltip stays pinned).
    assert_eq!(
        copy_steps(&["lalt"], KEYS, true, HeldAfter::Release),
        CopyBatches {
            press: vec![
                ("lalt", true),
                ("ctrl", false),
                ("alt", false),
                ("c", false),
                ("c", true),
            ],
            release: vec![("alt", true), ("ctrl", true)],
        }
    );
}

#[test]
fn a_held_ctrl_is_lifted_for_the_plain_copy_and_stays_up() {
    assert_eq!(
        copy_steps(&["lctrl"], KEYS, false, HeldAfter::Release),
        CopyBatches {
            press: vec![("lctrl", true), ("ctrl", false), ("c", false), ("c", true)],
            release: vec![("ctrl", true)],
        }
    );
}

#[test]
fn held_modifiers_come_back_down_while_the_hotkey_key_is_held() {
    // Alt+D held (popup closes on release): Alt is up for the advanced copy and down again
    // after it, so D's auto-repeat still matches the hotkey instead of walking the character.
    assert_eq!(
        copy_steps(&["lalt"], KEYS, true, HeldAfter::PressAgain),
        CopyBatches {
            press: vec![
                ("lalt", true),
                ("ctrl", false),
                ("alt", false),
                ("c", false),
                ("c", true),
            ],
            release: vec![("alt", true), ("ctrl", true), ("lalt", false)],
        }
    );
}

#[test]
fn any_window_of_the_game_process_counts_as_the_game() {
    assert_eq!(classify_foreground(11, 42, 42, 99), Foreground::Game);
    assert_eq!(classify_foreground(12, 42, 42, 99), Foreground::Game);
}

#[test]
fn refocuses_only_when_our_overlay_is_in_front() {
    assert_eq!(classify_foreground(99, 7, 42, 99), Foreground::Overlay);
    assert_eq!(classify_foreground(13, 7, 42, 99), Foreground::Other);
    // No foreground window, or no overlay yet: never the overlay.
    assert_eq!(classify_foreground(0, 0, 42, 0), Foreground::Other);
    assert_eq!(classify_foreground(13, 7, 42, 0), Foreground::Other);
    // Unknown process is never the game.
    assert_eq!(classify_foreground(13, 0, 0, 99), Foreground::Other);
}

#[test]
fn returns_text_once_the_sequence_changes() {
    let calls = Cell::new(0u32);
    let seq = || {
        calls.set(calls.get() + 1);
        if calls.get() > 3 { 8 } else { 7 }
    };
    let text = wait_for_new_text(7, COPY_TIMEOUT, TICK, seq, || Some("Rarity: Rare".into()));
    assert_eq!(text.as_deref(), Some("Rarity: Rare"));
    assert_eq!(calls.get(), 4);
}

#[test]
fn retries_while_the_clipboard_is_still_busy() {
    let reads = Cell::new(0u32);
    let read = || {
        reads.set(reads.get() + 1);
        (reads.get() > 2).then(|| "Item Class: Rings".to_string())
    };
    let text = wait_for_new_text(1, COPY_TIMEOUT, TICK, || 2, read);
    assert_eq!(text.as_deref(), Some("Item Class: Rings"));
    assert_eq!(reads.get(), 3);
}

#[test]
fn none_when_nothing_changes() {
    let start = Instant::now();
    let text = wait_for_new_text(
        5,
        Duration::from_millis(20),
        TICK,
        || 5,
        || panic!("must not read an unchanged clipboard"),
    );
    assert_eq!(text, None);
    assert!(start.elapsed() >= Duration::from_millis(20));
}

#[test]
fn none_when_new_content_has_no_text() {
    let text = wait_for_new_text(5, Duration::from_millis(20), TICK, || 6, || None);
    assert_eq!(text, None);
    let blank = wait_for_new_text(
        5,
        Duration::from_millis(20),
        TICK,
        || 6,
        || Some(" ".into()),
    );
    assert_eq!(blank, None);
}
