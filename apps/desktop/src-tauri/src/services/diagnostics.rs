//! The app log: where it goes, how big it gets, and how panics and webview errors reach it.
//! Personal data: Rust removes the Windows user name from paths in every file line. Game text
//! (character names in log lines) is scrubbed in TS before it is sent here.

use std::borrow::Cow;

use log::LevelFilter;
use tauri::Runtime;
use tauri::plugin::TauriPlugin;
use tauri_plugin_log::{Builder, RotationStrategy, Target, TargetKind};

/// One log file holds about this many bytes before it rotates; three old files are kept.
const MAX_FILE_BYTES: u128 = 1_000_000;
const KEEP_FILES: usize = 3;
/// Longest webview message we write; the rest is cut off.
pub const MAX_WEBVIEW_MESSAGE: usize = 4_000;

/// The log plugin: `UberExile.log` in the app's log folder (Info and up, capped and rotated, user
/// paths removed), plus the console in dev builds.
pub fn log_plugin<R: Runtime>() -> TauriPlugin<R> {
    let file = Target::new(TargetKind::LogDir { file_name: None }).format(|out, message, _| {
        // `message` is the line as the builder formatted it (timestamp, target, level, text).
        out.finish(format_args!("{}", scrub_user_path(&message.to_string())))
    });
    let mut targets = vec![file];
    if cfg!(debug_assertions) {
        targets.push(Target::new(TargetKind::Stdout));
    }
    let level = if cfg!(debug_assertions) {
        LevelFilter::Debug
    } else {
        LevelFilter::Info
    };
    let mut builder = Builder::new()
        .clear_targets()
        .targets(targets)
        .level(level)
        .max_file_size(MAX_FILE_BYTES)
        .rotation_strategy(RotationStrategy::KeepSome(KEEP_FILES));
    // Library internals: only their problems.
    for noisy in [
        "hyper",
        "hyper_util",
        "reqwest",
        "rustls",
        "tao",
        "wry",
        "tracing",
    ] {
        builder = builder.level_for(noisy, LevelFilter::Warn);
    }
    builder.build()
}

/// Logs every panic (thread, location, message) before the default hook runs. Release builds
/// have no console and abort on panic, so without this a crash leaves no trace.
pub fn install_panic_hook() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        log::error!(target: "panic", "{}", panic_line(info));
        log::logger().flush();
        previous(info);
    }));
}

fn panic_line(info: &std::panic::PanicHookInfo<'_>) -> String {
    let payload = info.payload();
    let message = payload
        .downcast_ref::<&str>()
        .map(|s| (*s).to_owned())
        .or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "(no message)".to_owned());
    let location = info
        .location()
        .map(|l| format!("{}:{}", l.file(), l.line()))
        .unwrap_or_else(|| "unknown location".to_owned());
    let thread = std::thread::current();
    let thread = thread.name().unwrap_or("unnamed");
    format!("thread '{thread}' panicked at {location}: {message}")
}

/// Severity of a webview message.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub enum WebviewLogLevel {
    Warn,
    Error,
}

/// Writes one webview error or warning, tagged with its window, as `webview::<window>`.
pub fn log_webview(window: &str, level: WebviewLogLevel, message: &str) {
    let message = cap(message, MAX_WEBVIEW_MESSAGE);
    let target = format!("webview::{window}");
    match level {
        WebviewLogLevel::Warn => log::warn!(target: &target, "{message}"),
        WebviewLogLevel::Error => log::error!(target: &target, "{message}"),
    }
}

fn cap(s: &str, max_chars: usize) -> Cow<'_, str> {
    match s.char_indices().nth(max_chars) {
        Some((end, _)) => Cow::Owned(format!("{}… (cut)", &s[..end])),
        None => Cow::Borrowed(s),
    }
}

/// Replaces the user name in `X:\Users\<name>` paths (also `/` and JSON-escaped `\\`) with
/// `<user>`. Same rule and test cases as `scrubPersonal` in `packages/domain`.
pub fn scrub_user_path(text: &str) -> Cow<'_, str> {
    let bytes = text.as_bytes();
    let mut out: Option<String> = None;
    let mut copied = 0;
    let mut i = 0;
    while i + 1 < bytes.len() {
        if let Some(name_start) = users_prefix_end(bytes, i) {
            let name_end = text[name_start..]
                .find(|c: char| {
                    matches!(
                        c,
                        '\\' | '/'
                            | ':'
                            | '*'
                            | '?'
                            | '"'
                            | '<'
                            | '>'
                            | '|'
                            | '['
                            | ']'
                            | ';'
                            | ','
                            | '='
                            | '+'
                            | '\r'
                            | '\n'
                    )
                })
                .map_or(text.len(), |n| name_start + n);
            if name_end > name_start {
                let buf = out.get_or_insert_with(|| String::with_capacity(text.len()));
                buf.push_str(&text[copied..name_start]);
                buf.push_str("<user>");
                copied = name_end;
                i = name_end;
                continue;
            }
        }
        i += 1;
    }
    match out {
        Some(mut buf) => {
            buf.push_str(&text[copied..]);
            Cow::Owned(buf)
        }
        None => Cow::Borrowed(text),
    }
}

/// If `X:<sep>Users<sep>` starts at `i` (a drive letter not preceded by a letter), returns where
/// the user name begins. `<sep>` is `/`, `\` or `\\`.
fn users_prefix_end(b: &[u8], i: usize) -> Option<usize> {
    if !b[i].is_ascii_alphabetic() || b.get(i + 1) != Some(&b':') {
        return None;
    }
    if i > 0 && b[i - 1].is_ascii_alphanumeric() {
        return None;
    }
    let after_sep = |at: usize| -> Option<usize> {
        match b.get(at)? {
            b'/' => Some(at + 1),
            b'\\' if b.get(at + 1) == Some(&b'\\') => Some(at + 2),
            b'\\' => Some(at + 1),
            _ => None,
        }
    };
    let users = after_sep(i + 2)?;
    let word = b.get(users..users + 5)?;
    if !word.eq_ignore_ascii_case(b"users") {
        return None;
    }
    after_sep(users + 5)
}

#[cfg(test)]
#[path = "diagnostics_tests.rs"]
mod tests;
