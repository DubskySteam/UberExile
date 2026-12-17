//! What a bug report needs from the OS: the Windows version and the last errors in the app log
//! (also from before a restart, so a crash can still be reported after it).

use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

/// How much of the end of each log file is read when looking for errors.
const TAIL_BYTES: u64 = 256 * 1024;
/// Longest error entry returned (a stack trace is cut after this).
const MAX_ENTRY_CHARS: usize = 1_500;

/// The last `max` error entries (oldest first) across the log files in `dir`, newest file last.
/// An entry is an `[ERROR]` line plus the lines that continue it (a stack trace).
pub fn recent_errors(dir: &Path, max: usize) -> Vec<String> {
    let Ok(read) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files: Vec<_> = read
        .filter_map(Result::ok)
        .filter(|e| e.path().extension().is_some_and(|x| x == "log"))
        .filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path())))
        .collect();
    files.sort();
    let mut entries = Vec::new();
    // The newest two files cover a rotation that happened just before the crash.
    for (_, path) in files.iter().rev().take(2).rev() {
        if let Some(text) = read_tail(path) {
            entries.extend(error_entries(&text));
        }
    }
    let skip = entries.len().saturating_sub(max);
    entries.split_off(skip)
}

fn read_tail(path: &Path) -> Option<String> {
    let mut file = fs::File::open(path).ok()?;
    let len = file.metadata().ok()?.len();
    file.seek(SeekFrom::Start(len.saturating_sub(TAIL_BYTES)))
        .ok()?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).ok()?;
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

/// Error entries in log text written by the app's log format
/// (`[2026-12-17][15:51:26][target][ERROR] message`).
pub fn error_entries(text: &str) -> Vec<String> {
    let mut entries = Vec::new();
    let mut current: Option<String> = None;
    for line in text.lines() {
        let starts_record = line.starts_with('[') && line.contains("][");
        if starts_record {
            entries.extend(current.take());
            if line.contains("][ERROR] ") {
                current = Some(line.to_owned());
            }
        } else if let Some(entry) = current.as_mut() {
            entry.push('\n');
            entry.push_str(line);
        }
    }
    entries.extend(current);
    entries
        .into_iter()
        .map(|e| cut(e, MAX_ENTRY_CHARS))
        .collect()
}

fn cut(s: String, max_chars: usize) -> String {
    match s.char_indices().nth(max_chars) {
        Some((end, _)) => format!("{}… (cut)", &s[..end]),
        None => s,
    }
}

/// "Windows 11 24H2 (build 26200.7462)". Windows 11 still says "Windows 10" in `ProductName`,
/// so the name comes from the build number.
pub fn format_windows_version(
    display: Option<&str>,
    build: Option<u32>,
    ubr: Option<u32>,
) -> String {
    let name = match build {
        Some(b) if b >= 22_000 => "Windows 11",
        Some(_) => "Windows 10",
        None => "Windows",
    };
    let mut out = name.to_owned();
    if let Some(d) = display.filter(|d| !d.is_empty()) {
        out.push(' ');
        out.push_str(d);
    }
    if let Some(b) = build {
        out.push_str(&format!(" (build {b}"));
        if let Some(u) = ubr {
            out.push_str(&format!(".{u}"));
        }
        out.push(')');
    }
    out
}

#[cfg(windows)]
pub fn windows_version() -> String {
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{
        HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD, RRF_RT_REG_SZ, RegGetValueW,
    };
    use windows::core::{PCWSTR, w};

    const KEY: PCWSTR = w!(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion");

    let string = |name: PCWSTR| -> Option<String> {
        let mut buf = [0u16; 128];
        let mut size = u32::try_from(std::mem::size_of_val(&buf)).ok()?;
        // SAFETY: buf/size describe a valid writable buffer; key and value names are static.
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                KEY,
                name,
                RRF_RT_REG_SZ,
                None,
                Some(buf.as_mut_ptr().cast()),
                Some(&mut size),
            )
        };
        if status != ERROR_SUCCESS {
            return None;
        }
        let len = (size as usize / 2).min(buf.len());
        Some(
            String::from_utf16_lossy(&buf[..len])
                .trim_end_matches('\0')
                .to_owned(),
        )
    };
    let dword = |name: PCWSTR| -> Option<u32> {
        let mut value = 0u32;
        let mut size = u32::try_from(std::mem::size_of::<u32>()).ok()?;
        // SAFETY: value/size describe a valid writable u32; key and value names are static.
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                KEY,
                name,
                RRF_RT_REG_DWORD,
                None,
                Some((&raw mut value).cast()),
                Some(&mut size),
            )
        };
        (status == ERROR_SUCCESS).then_some(value)
    };
    let build = string(w!("CurrentBuildNumber")).and_then(|b| b.parse().ok());
    format_windows_version(
        string(w!("DisplayVersion")).as_deref(),
        build,
        dword(w!("UBR")),
    )
}

#[cfg(not(windows))]
pub fn windows_version() -> String {
    std::env::consts::OS.to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_windows_by_build() {
        assert_eq!(
            format_windows_version(Some("24H2"), Some(26_200), Some(7462)),
            "Windows 11 24H2 (build 26200.7462)"
        );
        assert_eq!(
            format_windows_version(Some("22H2"), Some(19_045), None),
            "Windows 10 22H2 (build 19045)"
        );
        assert_eq!(format_windows_version(None, None, None), "Windows");
    }

    #[test]
    fn collects_error_entries_with_their_stack() {
        let log = "\
[2026-12-17][15:51:20][uberexile_lib::services::hotkeys][INFO] hotkeys: registered Ctrl+D
[2026-12-17][15:51:26][webview::main][ERROR] unhandled rejection: Error: boom
    at a (app.js:1:2)
    at b (app.js:3:4)
[2026-12-17][15:51:27][webview::main][WARN] slow
[2026-12-17][15:51:28][panic][ERROR] thread 'main' panicked at src/lib.rs:9: oops";
        assert_eq!(
            error_entries(log),
            vec![
                "[2026-12-17][15:51:26][webview::main][ERROR] unhandled rejection: Error: boom\n    at a (app.js:1:2)\n    at b (app.js:3:4)".to_owned(),
                "[2026-12-17][15:51:28][panic][ERROR] thread 'main' panicked at src/lib.rs:9: oops".to_owned(),
            ]
        );
        assert!(error_entries("no records\n[INFO] x").is_empty());
    }

    #[test]
    fn reads_the_last_errors_across_log_files() {
        let dir = std::env::temp_dir().join(format!("uberexile-diag-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let line = |n: u32| format!("[2026-12-17][15:51:{n:02}][t][ERROR] e{n}\n");
        fs::write(
            dir.join("UberExile_old.log"),
            (1..=3).map(line).collect::<String>(),
        )
        .unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        fs::write(
            dir.join("UberExile.log"),
            (4..=5).map(line).collect::<String>(),
        )
        .unwrap();
        fs::write(dir.join("notes.txt"), line(9)).unwrap();
        let got = recent_errors(&dir, 3);
        fs::remove_dir_all(&dir).unwrap();
        let tails: Vec<_> = got.iter().map(|e| e.rsplit(' ').next().unwrap()).collect();
        assert_eq!(tails, ["e3", "e4", "e5"]);
        assert!(recent_errors(Path::new("Z:/no/such/dir"), 5).is_empty());
    }

    #[test]
    fn cuts_long_entries() {
        let long = format!("[a][b][t][ERROR] {}", "x".repeat(MAX_ENTRY_CHARS * 2));
        let e = &error_entries(&long)[0];
        assert!(e.ends_with("… (cut)"));
        assert!(e.chars().count() <= MAX_ENTRY_CHARS + 10);
    }
}
