//! Tails Client.txt: polls file length, reads appended bytes, emits complete lines as `LogLines`.
//! Polling (not fs notify) because the game appends to one huge file and notify is unreliable there.

use std::fs::File;
use std::io::{self, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use tauri::AppHandle;
use tauri_specta::Event;

use crate::error::AppResult;
use crate::events::{LogLines, LogTailState, LogTailStatus};

const POLL_INTERVAL: Duration = Duration::from_millis(250);
/// Upper bound per poll so a huge backlog never blocks the thread or floods the UI.
const MAX_READ_PER_POLL: u64 = 1024 * 1024;

/// Pure tail state machine (no Tauri), unit-tested below.
pub struct TailReader {
    path: PathBuf,
    pos: u64,
    partial: Vec<u8>,
    found: bool,
}

impl TailReader {
    /// `from_end`: skip existing content (normal mode). A file that does not exist yet is read from 0.
    pub fn new(path: PathBuf, from_end: bool) -> Self {
        let pos = if from_end {
            std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0)
        } else {
            0
        };
        Self {
            path,
            pos,
            partial: Vec::new(),
            found: false,
        }
    }

    /// Whether the last successful `poll` saw the file.
    pub fn found(&self) -> bool {
        self.found
    }

    /// Returns complete lines appended since the last call (without `\r\n`).
    /// A missing file yields no lines; a truncated/rotated file restarts from 0.
    pub fn poll(&mut self) -> io::Result<Vec<String>> {
        let len = match std::fs::metadata(&self.path) {
            Ok(m) => m.len(),
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                self.found = false;
                return Ok(Vec::new());
            }
            Err(e) => return Err(e),
        };
        self.found = true;
        if len < self.pos {
            self.pos = 0;
            self.partial.clear();
        }
        if len == self.pos {
            return Ok(Vec::new());
        }

        let mut file = File::open(&self.path)?;
        file.seek(SeekFrom::Start(self.pos))?;
        let mut buf = Vec::new();
        file.take((len - self.pos).min(MAX_READ_PER_POLL))
            .read_to_end(&mut buf)?;
        self.pos += buf.len() as u64;
        self.partial.extend_from_slice(&buf);

        let mut lines = Vec::new();
        let mut start = 0;
        for (i, byte) in self.partial.iter().enumerate() {
            if *byte == b'\n' {
                let mut line = &self.partial[start..i];
                if line.last() == Some(&b'\r') {
                    line = &line[..line.len() - 1];
                }
                lines.push(String::from_utf8_lossy(line).into_owned());
                start = i + 1;
            }
        }
        self.partial.drain(..start);
        Ok(lines)
    }
}

/// State after one poll (pure, unit-tested).
pub fn state_after_poll(
    path: &Path,
    result: &io::Result<Vec<String>>,
    found: bool,
) -> LogTailState {
    let path = Some(path.to_string_lossy().into_owned());
    match result {
        // `found` may be stale after an error; it is ignored here and reset by the next Ok poll.
        Err(e) => LogTailState {
            state: LogTailStatus::Error,
            path,
            error: Some(e.to_string()),
        },
        Ok(_) => LogTailState {
            state: if found {
                LogTailStatus::Watching
            } else {
                LogTailStatus::Missing
            },
            path,
            error: None,
        },
    }
}

struct Running {
    stop: Arc<AtomicBool>,
    handle: JoinHandle<()>,
}

/// Managed state (`app.manage`). One tail at a time.
pub struct LogTail {
    running: Mutex<Option<Running>>,
    state: Arc<Mutex<LogTailState>>,
}

impl Default for LogTail {
    fn default() -> Self {
        Self {
            running: Mutex::new(None),
            state: Arc::new(Mutex::new(LogTailState::STOPPED)),
        }
    }
}

impl LogTail {
    pub fn start(&self, app: AppHandle, path: PathBuf) -> AppResult<()> {
        self.halt();
        let stop = Arc::new(AtomicBool::new(false));
        let thread_stop = Arc::clone(&stop);
        let state = Arc::clone(&self.state);
        let handle = std::thread::Builder::new()
            .name("log-tail".into())
            .spawn(move || run_loop(&app, path, &thread_stop, &state))?;
        *self.running.lock().expect("log tail lock poisoned") = Some(Running { stop, handle });
        Ok(())
    }

    pub fn stop(&self, app: &AppHandle) {
        self.halt();
        publish(app, &self.state, LogTailState::STOPPED);
    }

    /// Stops the thread without publishing (a new tail publishes its own state right away).
    fn halt(&self) {
        let taken = self.running.lock().expect("log tail lock poisoned").take();
        if let Some(r) = taken {
            r.stop.store(true, Ordering::Relaxed);
            let _ = r.handle.join();
        }
    }

    pub fn status(&self) -> LogTailState {
        self.state.lock().expect("log tail state poisoned").clone()
    }
}

/// Stores `next` and emits `LogTailState` only if it changed.
fn publish(app: &AppHandle, state: &Mutex<LogTailState>, next: LogTailState) {
    let mut guard = state.lock().expect("log tail state poisoned");
    if *guard == next {
        return;
    }
    if let Some(err) = &next.error {
        log::warn!("log tail: {err}");
    }
    *guard = next.clone();
    drop(guard);
    if let Err(e) = next.emit(app) {
        log::warn!("log tail: state emit failed: {e}");
    }
}

fn run_loop(app: &AppHandle, path: PathBuf, stop: &AtomicBool, state: &Mutex<LogTailState>) {
    let mut reader = TailReader::new(path.clone(), true);
    while !stop.load(Ordering::Relaxed) {
        let result = reader.poll();
        publish(app, state, state_after_poll(&path, &result, reader.found()));
        if let Ok(lines) = result
            && !lines.is_empty()
            && let Err(e) = (LogLines { lines }).emit(app)
        {
            log::warn!("log tail: emit failed: {e}");
        }
        std::thread::sleep(POLL_INTERVAL);
    }
}

#[cfg(test)]
mod tests {
    use super::{TailReader, state_after_poll};
    use crate::events::LogTailStatus;
    use std::io::Write;

    fn append(path: &std::path::Path, text: &str) {
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(path)
            .unwrap();
        f.write_all(text.as_bytes()).unwrap();
    }

    #[test]
    fn skips_existing_content_and_reads_new_lines() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Client.txt");
        append(&path, "old line\r\n");
        let mut r = TailReader::new(path.clone(), true);
        assert!(r.poll().unwrap().is_empty());
        append(&path, "a\r\nb\n");
        assert_eq!(r.poll().unwrap(), vec!["a", "b"]);
    }

    #[test]
    fn buffers_partial_lines_until_newline() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Client.txt");
        let mut r = TailReader::new(path.clone(), true);
        append(&path, "hal");
        assert!(r.poll().unwrap().is_empty());
        append(&path, "f\r\n");
        assert_eq!(r.poll().unwrap(), vec!["half"]);
    }

    #[test]
    fn restarts_after_truncation() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Client.txt");
        append(&path, "one\ntwo\n");
        let mut r = TailReader::new(path.clone(), true);
        std::fs::write(&path, "x\n").unwrap();
        assert_eq!(r.poll().unwrap(), vec!["x"]);
    }

    #[test]
    fn missing_file_is_not_an_error() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("missing.txt");
        let mut r = TailReader::new(path.clone(), true);
        assert!(r.poll().unwrap().is_empty());
        append(&path, "first\n");
        assert_eq!(r.poll().unwrap(), vec!["first"]);
    }

    #[test]
    fn state_reflects_missing_watching_and_errors() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Client.txt");
        let mut r = TailReader::new(path.clone(), true);
        let res = r.poll();
        assert_eq!(
            state_after_poll(&path, &res, r.found()).state,
            LogTailStatus::Missing
        );
        append(&path, "x\n");
        let res = r.poll();
        let s = state_after_poll(&path, &res, r.found());
        assert_eq!(s.state, LogTailStatus::Watching);
        assert_eq!(s.path.as_deref(), path.to_str());
        assert!(s.error.is_none());

        let err: std::io::Result<Vec<String>> = Err(std::io::Error::other("denied"));
        let s = state_after_poll(&path, &err, true);
        assert_eq!(s.state, LogTailStatus::Error);
        assert_eq!(s.error.as_deref(), Some("denied"));
    }
}
