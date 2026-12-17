//! Opt-in crash reports (Sentry). Nothing is set up, and nothing is sent, unless the player turned
//! them on in Settings → Help. Panics and webview crashes become reports; other errors from the
//! app's own code too. Warnings and webview `console.error` lines only ride along as context.
//! Every report is scrubbed of the Windows user name, and the host name and user are cleared,
//! before it leaves. Webview text arrives through the log, already scrubbed of game text.

use std::borrow::Cow;
use std::collections::VecDeque;
use std::sync::{Arc, Mutex, TryLockError};
use std::time::Duration;

use log::{Level as LogLevel, Log, Metadata, Record};
use sentry::protocol::{Breadcrumb, Event, Level};
use sentry::{Client, ClientOptions, Hub};
use serde_json::Value;

use crate::services::diagnostics::scrub_user_path;

/// Context lines kept for the next report.
const MAX_BREADCRUMBS: usize = 50;

/// The last log lines (as breadcrumbs), kept here and not in a hub's scope: the panic integration
/// reports on the panicking thread's hub, whose scope is a snapshot from that thread's first use,
/// so it would carry stale or no lines. `before_send` attaches these to every report instead.
static RECENT: Mutex<VecDeque<Breadcrumb>> = Mutex::new(VecDeque::new());
/// How long turning reports off may wait for reports still being sent.
const CLOSE_TIMEOUT: Duration = Duration::from_secs(1);

/// The one Sentry client, while reports are on. Bound to the main hub, not a thread's: the
/// switch can be flipped from any thread, and the logger reports from every thread. The panic
/// integration still reports on the panicking thread's hub, a copy of the main hub from that
/// thread's first panic; with `panic = "abort"` (release) the first panic ends the app anyway.
static CLIENT: Mutex<Option<Arc<Client>>> = Mutex::new(None);

/// Turns crash reports on or off; returns whether they are on now. Stays off when `dsn` is
/// empty or invalid (a build without crash reports).
pub fn set_enabled(on: bool, dsn: &str, release: &str) -> bool {
    let mut slot = CLIENT
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    if on && slot.is_none() {
        if let Some(client) = start_client(dsn, release) {
            Hub::main().bind_client(Some(client.clone()));
            *slot = Some(client);
        }
    } else if !on && let Some(client) = slot.take() {
        Hub::main().bind_client(None);
        client.close(Some(CLOSE_TIMEOUT));
        lock(&RECENT).clear();
    }
    slot.is_some()
}

fn start_client(dsn: &str, release: &str) -> Option<Arc<Client>> {
    let dsn = dsn.parse().ok()?;
    let mut options = ClientOptions::new();
    options.dsn = Some(dsn);
    options.release = Some(Cow::Owned(release.to_owned()));
    options.send_default_pii = false;
    options.attach_stacktrace = false;
    options.before_send = Some(Arc::new(|event| scrub_event(with_recent(event, &RECENT))));
    let options = sentry::apply_defaults(options);
    Some(Arc::new(Client::from(options)))
}

/// Whether the stored settings (`settings.json` text) have crash reports on. Anything unreadable
/// counts as off.
pub fn enabled_in_settings(settings_json: &str) -> bool {
    serde_json::from_str::<Value>(settings_json)
        .ok()
        .and_then(|v| v.pointer("/app/diagnostics/crashReports")?.as_bool())
        .unwrap_or(false)
}

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

fn remember(recent: &Mutex<VecDeque<Breadcrumb>>, crumb: Breadcrumb) {
    let mut recent = lock(recent);
    if recent.len() == MAX_BREADCRUMBS {
        recent.pop_front();
    }
    recent.push_back(crumb);
}

/// The report with the last log lines as its breadcrumbs. Skipped, not waited for, if the list
/// is busy (a panic while it was being written).
fn with_recent(mut event: Event<'static>, recent: &Mutex<VecDeque<Breadcrumb>>) -> Event<'static> {
    let lines = match recent.try_lock() {
        Ok(lines) => lines,
        Err(TryLockError::Poisoned(e)) => e.into_inner(),
        Err(TryLockError::WouldBlock) => return event,
    };
    event.breadcrumbs.values.extend(lines.iter().cloned());
    event
}

/// Removes the Windows user name from every text in a report (message, exception, stack frames,
/// module paths, context) and drops the host name and user. A report that can't be checked is
/// not sent.
pub fn scrub_event(event: Event<'static>) -> Option<Event<'static>> {
    let mut event: Event<'static> = scrubbed(&event)?;
    event.server_name = None;
    event.user = None;
    Some(event)
}

fn scrubbed<T: serde::Serialize + serde::de::DeserializeOwned>(item: &T) -> Option<T> {
    let mut value = serde_json::to_value(item).ok()?;
    scrub_value(&mut value);
    serde_json::from_value(value).ok()
}

fn scrub_value(value: &mut Value) {
    match value {
        Value::String(s) => {
            if let Cow::Owned(clean) = scrub_user_path(s) {
                *s = clean;
            }
        }
        Value::Array(items) => items.iter_mut().for_each(scrub_value),
        Value::Object(map) => map.values_mut().for_each(scrub_value),
        _ => {}
    }
}

/// What a log record becomes in a crash report.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Report {
    /// A report of its own.
    Event,
    /// Context sent with the next report.
    Breadcrumb,
    Skip,
}

pub fn report_kind(level: LogLevel, target: &str) -> Report {
    let webview = target.starts_with("webview::");
    match level {
        // The panic integration reports panics itself, with a stack.
        LogLevel::Error if target == "panic" => Report::Skip,
        LogLevel::Error if webview && !target.ends_with("::crash") => Report::Breadcrumb,
        LogLevel::Error => Report::Event,
        LogLevel::Warn | LogLevel::Info => Report::Breadcrumb,
        LogLevel::Debug | LogLevel::Trace => Report::Skip,
    }
}

/// Writes every record to the app log as before, and, while crash reports are on, passes it on
/// to Sentry as a report or context line (see [`report_kind`]).
pub struct ReportingLogger {
    inner: Box<dyn Log>,
}

impl ReportingLogger {
    pub fn new(inner: Box<dyn Log>) -> Self {
        Self { inner }
    }
}

impl Log for ReportingLogger {
    fn enabled(&self, metadata: &Metadata<'_>) -> bool {
        self.inner.enabled(metadata)
    }

    fn log(&self, record: &Record<'_>) {
        self.inner.log(record);
        if !self.inner.enabled(record.metadata()) {
            return;
        }
        let hub = Hub::main();
        if hub.client().is_none() {
            return;
        }
        let target = record.target().to_owned();
        let message = record.args().to_string();
        match report_kind(record.level(), &target) {
            Report::Event => {
                hub.capture_event(Event {
                    level: Level::Error,
                    logger: Some(target),
                    message: Some(message),
                    ..Event::default()
                });
            }
            Report::Breadcrumb => remember(
                &RECENT,
                Breadcrumb {
                    ty: "log".into(),
                    category: Some(target),
                    level: sentry_level(record.level()),
                    message: Some(message),
                    ..Breadcrumb::default()
                },
            ),
            Report::Skip => {}
        }
    }

    fn flush(&self) {
        self.inner.flush();
    }
}

fn sentry_level(level: LogLevel) -> Level {
    match level {
        LogLevel::Error => Level::Error,
        LogLevel::Warn => Level::Warning,
        LogLevel::Info => Level::Info,
        LogLevel::Debug | LogLevel::Trace => Level::Debug,
    }
}

#[cfg(test)]
#[path = "crash_reports_tests.rs"]
mod tests;
