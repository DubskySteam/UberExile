use std::collections::BTreeMap;
use std::sync::atomic::{AtomicUsize, Ordering};

use sentry::protocol::{Exception, Frame, Stacktrace, User, Values};

use super::*;

#[test]
fn nothing_is_set_up_while_off_and_turning_off_unbinds() {
    // The only test that touches the global client.
    assert!(!set_enabled(
        false,
        "https://key@example.invalid/1",
        "uberexile@0.0.0"
    ));
    assert!(Hub::main().client().is_none());

    // A build without a DSN can't turn them on.
    assert!(!set_enabled(true, "", "uberexile@0.0.0"));
    assert!(Hub::main().client().is_none());

    assert!(set_enabled(
        true,
        "https://key@example.invalid/1",
        "uberexile@0.0.0"
    ));
    assert!(Hub::main().client().is_some());

    assert!(!set_enabled(
        false,
        "https://key@example.invalid/1",
        "uberexile@0.0.0"
    ));
    assert!(Hub::main().client().is_none());
}

#[test]
fn reads_the_switch_from_the_settings_file() {
    assert!(enabled_in_settings(
        r#"{"app":{"diagnostics":{"crashReports":true}}}"#
    ));
    assert!(!enabled_in_settings(
        r#"{"app":{"diagnostics":{"crashReports":false}}}"#
    ));
    assert!(!enabled_in_settings(r#"{"app":{"theme":"ember"}}"#));
    assert!(!enabled_in_settings(
        r#"{"app":{"diagnostics":{"crashReports":"yes"}}}"#
    ));
    assert!(!enabled_in_settings("not json"));
    assert!(!enabled_in_settings(""));
}

#[test]
fn only_crashes_and_rust_errors_become_reports() {
    use LogLevel::*;
    assert_eq!(report_kind(Error, "panic"), Report::Skip);
    assert_eq!(report_kind(Error, "webview::main::crash"), Report::Event);
    assert_eq!(report_kind(Error, "webview::overlay::crash"), Report::Event);
    assert_eq!(report_kind(Error, "webview::main"), Report::Breadcrumb);
    assert_eq!(
        report_kind(Error, "uberexile_lib::services::main_window"),
        Report::Event
    );
    assert_eq!(report_kind(Warn, "webview::main"), Report::Breadcrumb);
    assert_eq!(
        report_kind(Info, "uberexile_lib::services::hotkeys"),
        Report::Breadcrumb
    );
    assert_eq!(report_kind(Debug, "uberexile_lib"), Report::Skip);
    assert_eq!(report_kind(Trace, "uberexile_lib"), Report::Skip);
}

#[test]
fn reports_lose_the_user_name_host_name_and_user() {
    let path = r"C:\Users\Jane Doe\AppData\Local\UberExile\uberexile.exe";
    let mut extra = BTreeMap::new();
    extra.insert("exe".to_owned(), Value::String(path.to_owned()));
    let event = Event {
        message: Some(format!("could not open {path}")),
        server_name: Some("JANES-PC".into()),
        user: Some(User {
            username: Some("Jane Doe".into()),
            ..User::default()
        }),
        exception: Values {
            values: vec![Exception {
                ty: "panic".into(),
                value: Some(format!("failed at {path}")),
                stacktrace: Some(Stacktrace {
                    frames: vec![Frame {
                        abs_path: Some(r"C:\Users\Jane Doe\src\lib.rs".into()),
                        filename: Some("lib.rs".into()),
                        ..Frame::default()
                    }],
                    ..Stacktrace::default()
                }),
                ..Exception::default()
            }],
        },
        extra,
        ..Event::default()
    };
    let out = scrub_event(event).expect("kept");
    let json = serde_json::to_string(&out).unwrap();
    assert!(!json.contains("Jane"), "{json}");
    assert!(!json.contains("JANES-PC"), "{json}");
    assert!(json.contains(r"C:\\Users\\<user>\\AppData"), "{json}");
    assert_eq!(out.server_name, None);
    assert_eq!(out.user, None);
    assert_eq!(
        out.exception.values[0].stacktrace.as_ref().unwrap().frames[0]
            .abs_path
            .as_deref(),
        Some(r"C:\Users\<user>\src\lib.rs")
    );
}

#[test]
fn reports_carry_the_last_log_lines_from_any_thread_scrubbed() {
    let recent = Mutex::new(VecDeque::new());
    std::thread::scope(|scope| {
        scope.spawn(|| {
            for n in 0..MAX_BREADCRUMBS + 5 {
                remember(
                    &recent,
                    Breadcrumb {
                        message: Some(format!("line {n} C:/Users/jane/Documents/Client.txt")),
                        ..Breadcrumb::default()
                    },
                );
            }
        });
    });
    // A panic report from another thread than the one that logged.
    let event = scrub_event(with_recent(Event::default(), &recent)).expect("kept");
    let lines = &event.breadcrumbs.values;
    assert_eq!(lines.len(), MAX_BREADCRUMBS);
    assert_eq!(
        lines[0].message.as_deref(),
        Some("line 5 C:/Users/<user>/Documents/Client.txt")
    );
    assert_eq!(
        lines.last().unwrap().message.as_deref(),
        Some(
            format!(
                "line {} C:/Users/<user>/Documents/Client.txt",
                MAX_BREADCRUMBS + 4
            )
            .as_str()
        )
    );

    // A busy list is skipped, not waited for.
    let held = recent.lock().unwrap();
    assert!(
        with_recent(Event::default(), &recent)
            .breadcrumbs
            .values
            .is_empty()
    );
    drop(held);
}

struct Counting(AtomicUsize);

impl Log for Counting {
    fn enabled(&self, _: &Metadata<'_>) -> bool {
        true
    }
    fn log(&self, _: &Record<'_>) {
        self.0.fetch_add(1, Ordering::Relaxed);
    }
    fn flush(&self) {}
}

#[test]
fn the_log_file_gets_every_record() {
    let inner = Box::leak(Box::new(Counting(AtomicUsize::new(0))));
    struct Ref(&'static Counting);
    impl Log for Ref {
        fn enabled(&self, m: &Metadata<'_>) -> bool {
            self.0.enabled(m)
        }
        fn log(&self, r: &Record<'_>) {
            self.0.log(r);
        }
        fn flush(&self) {}
    }
    let logger = ReportingLogger::new(Box::new(Ref(inner)));
    for level in [LogLevel::Error, LogLevel::Warn, LogLevel::Debug] {
        logger.log(
            &Record::builder()
                .level(level)
                .target("webview::main::crash")
                .args(format_args!("boom"))
                .build(),
        );
    }
    assert_eq!(inner.0.load(Ordering::Relaxed), 3);
}
