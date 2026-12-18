//! The app log: where it goes, how big it gets, and how panics and webview errors reach it.
//! Every record also passes the crash-report logger, which sends nothing unless reports are on.
//! Personal data: Rust removes the Windows user name from paths in every file line. Game text
//! (character names in log lines) is scrubbed in TS before it is sent here.

use std::borrow::Cow;

use log::LevelFilter;
use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_log::{Builder, RotationStrategy, Target, TargetKind};

use crate::services::crash_reports::{self, ReportingLogger};

/// One log file holds about this many bytes before it rotates; three old files are kept.
const MAX_FILE_BYTES: u128 = 1_000_000;
const KEEP_FILES: usize = 3;
/// Longest webview message we write; the rest is cut off.
pub const MAX_WEBVIEW_MESSAGE: usize = 4_000;

/// The app log: `UberExile.log` in the app's log folder (Info and up, capped and rotated, user
/// paths removed), plus the console in dev builds. Its logger is wrapped by the crash-report
/// logger, and crash reports start right away if the player turned them on, so a crash early in
/// the start is reported too.
///
/// Only the logger of tauri-plugin-log is used, never its plugin: the webviews log through our own
/// `diagnostics_log` command. Registering a plugin from here would also hang the app at launch:
/// Tauri holds its plugin list locked while it runs this setup.
pub fn log_plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("uberexile-log")
        .setup(|app, _api| {
            let (_unused_plugin, level, logger) = log_builder().split(app)?;
            log::set_boxed_logger(Box::new(ReportingLogger::new(logger)))?;
            log::set_max_level(level);
            start_crash_reports(app);
            Ok(())
        })
        .build()
}

/// The release name crash reports carry: `uberexile@<version>`.
pub fn release_name<R: Runtime>(app: &AppHandle<R>) -> String {
    format!("uberexile@{}", app.package_info().version)
}

/// Turns crash reports on at start when settings.json has them on (the webview syncs the switch
/// later, but would miss a crash during the start).
fn start_crash_reports<R: Runtime>(app: &AppHandle<R>) {
    let Ok(dir) = app.path().app_data_dir() else {
        return;
    };
    let settings = std::fs::read_to_string(dir.join("settings.json")).unwrap_or_default();
    if crash_reports::enabled_in_settings(&settings)
        && crash_reports::set_enabled(true, crate::project::SENTRY_DSN, &release_name(app))
    {
        log::info!("crash reports: on");
    }
}

fn log_builder() -> Builder {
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
    builder
}

/// Logs every panic (thread, location, message) before the default hook runs. Release builds
/// have no console and abort on panic, so without this a crash leaves no trace.
pub fn install_panic_hook() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        log::error!(target: "panic", "{}", panic_line(info));
        log::logger().flush();
        previous(info);
        // Smoke runs fail on a panic on any thread, which a debug build would otherwise survive.
        super::smoke::on_panic();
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

/// Severity of a webview message. `Crash`: an uncaught error, or a page, widget or window that
/// broke; logged as an error with the target `webview::<window>::crash`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub enum WebviewLogLevel {
    Warn,
    Error,
    Crash,
}

/// Writes one webview error or warning, tagged with its window, as `webview::<window>`.
pub fn log_webview(window: &str, level: WebviewLogLevel, message: &str) {
    let message = cap(message, MAX_WEBVIEW_MESSAGE);
    match level {
        WebviewLogLevel::Warn => log::warn!(target: &format!("webview::{window}"), "{message}"),
        WebviewLogLevel::Error => log::error!(target: &format!("webview::{window}"), "{message}"),
        WebviewLogLevel::Crash => {
            log::error!(target: &format!("webview::{window}::crash"), "{message}");
            super::smoke::on_crash(window);
        }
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
