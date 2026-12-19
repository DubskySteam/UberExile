//! OS services. Each owns one concern and is unit-testable without a running app where possible.

pub mod aspect_lock;
pub mod crash_reports;
pub mod diagnostics;
pub mod diagnostics_info;
pub mod discord_rpc;
pub mod export_image;
pub mod game_process;
pub mod game_window;
pub mod held_keys;
pub mod hotkeys;
pub mod input;
#[cfg(all(windows, debug_assertions))]
pub mod keytrace;
pub mod log_path;
pub mod log_tail;
pub mod main_window;
pub mod net_probe;
pub mod overlay;
pub mod smoke;
pub mod storage_usage;
pub mod tray;

/// Window labels: must match `tauri.conf.json` and `capabilities/*.json`.
pub const MAIN_WINDOW: &str = "main";
pub const OVERLAY_WINDOW: &str = "overlay";
