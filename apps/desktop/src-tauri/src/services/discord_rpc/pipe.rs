//! Opening Discord's local IPC endpoint. Windows: named pipe `\\.\pipe\discord-ipc-N`.

use std::io;

pub type Pipe = std::fs::File;

/// Discord listens on the first free `discord-ipc-N` (N = 0..9). Returns the last error if none
/// opens; `NotFound` (no pipe at all) means Discord is not running.
#[cfg(windows)]
pub fn open() -> io::Result<Pipe> {
    let mut last = None;
    for n in 0..10 {
        let path = format!(r"\\.\pipe\discord-ipc-{n}");
        match std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .open(path)
        {
            Ok(f) => return Ok(f),
            Err(e) => last = Some(e),
        }
    }
    Err(match last {
        Some(e) if e.kind() != io::ErrorKind::NotFound => e,
        _ => io::Error::new(io::ErrorKind::NotFound, "Discord is not running"),
    })
}

#[cfg(not(windows))]
pub fn open() -> io::Result<Pipe> {
    Err(io::Error::new(
        io::ErrorKind::Unsupported,
        "Discord presence is only supported on Windows",
    ))
}
