use tauri::{AppHandle, State};

use crate::error::AppResult;
use crate::services::net_probe::NetProbe;

/// Starts a latency probe run to an IPv4 `target` for `seconds` (1..=900, at most 1 probe per second).
/// Replaces a running one. Returns the run id carried by `NetProbeSample` / `NetProbeDone`.
/// Async so stopping a previous run (≤ 1 s) never blocks the main thread.
#[tauri::command]
#[specta::specta]
pub async fn net_probe_start(
    app: AppHandle,
    probe: State<'_, NetProbe>,
    target: String,
    seconds: u32,
) -> AppResult<u32> {
    probe.start(app, &target, seconds)
}

/// Stops the running probe, if any (a `NetProbeDone` with `completed: false` follows).
#[tauri::command]
#[specta::specta]
pub async fn net_probe_stop(probe: State<'_, NetProbe>) -> AppResult<()> {
    probe.stop();
    Ok(())
}
