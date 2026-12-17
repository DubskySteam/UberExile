use std::sync::Mutex;

use super::*;

/// Shared with `scrubPersonal` in `packages/domain`: input<TAB>expected per line.
const PATH_CASES: &str =
    include_str!("../../../../../packages/domain/fixtures/diagnostics/syn-user-paths.tsv");

#[test]
fn scrubs_user_paths_like_the_domain_scrubber() {
    let mut n = 0;
    for line in PATH_CASES
        .lines()
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
    {
        let (input, expected) = line.split_once('\t').expect("input<TAB>expected");
        assert_eq!(scrub_user_path(input), expected, "case: {input}");
        n += 1;
    }
    assert!(n >= 5, "the shared cases were not read");
}

#[test]
fn leaves_text_without_user_paths_borrowed() {
    for text in [
        "",
        "C:",
        "no paths",
        "AC:\\Users\\x",
        "C:\\Users",
        "é C:\\Programs\\x",
    ] {
        assert!(matches!(scrub_user_path(text), Cow::Borrowed(_)), "{text}");
    }
}

#[test]
fn caps_long_webview_messages_on_a_char_boundary() {
    assert_eq!(cap("short", 10), "short");
    let long = "é".repeat(12);
    assert_eq!(cap(&long, 10), format!("{}… (cut)", "é".repeat(10)));
}

struct Capture(Mutex<Vec<String>>);

impl log::Log for Capture {
    fn enabled(&self, _: &log::Metadata<'_>) -> bool {
        true
    }
    fn log(&self, record: &log::Record<'_>) {
        let line = format!(
            "[{}][{}] {}",
            record.target(),
            record.level(),
            record.args()
        );
        self.0.lock().unwrap().push(line);
    }
    fn flush(&self) {}
}

static CAPTURE: Capture = Capture(Mutex::new(Vec::new()));

fn captured() -> Vec<String> {
    // The only test logger in this crate; a second `set_logger` call just fails.
    let _ = log::set_logger(&CAPTURE);
    log::set_max_level(LevelFilter::Trace);
    CAPTURE.0.lock().unwrap().clone()
}

#[test]
fn panics_are_logged_with_location_and_message() {
    captured();
    install_panic_hook();
    let result = std::panic::catch_unwind(|| panic!("diagnostics test boom {}", 42));
    let _ = std::panic::take_hook(); // back to the default hook
    assert!(result.is_err());
    let lines = captured();
    let line = lines
        .iter()
        .find(|l| l.contains("diagnostics test boom 42"))
        .expect("the panic was not logged");
    assert!(line.starts_with("[panic][ERROR]"), "{line}");
    assert!(line.contains("diagnostics_tests.rs:"), "{line}");
}

#[test]
fn webview_messages_are_logged_under_their_window() {
    captured();
    log_webview(
        "overlay",
        WebviewLogLevel::Error,
        "TypeError: x is undefined",
    );
    log_webview("main", WebviewLogLevel::Warn, "slow render");
    let lines = captured();
    assert!(lines.contains(&"[webview::overlay][ERROR] TypeError: x is undefined".to_owned()));
    assert!(lines.contains(&"[webview::main][WARN] slow render".to_owned()));
}
