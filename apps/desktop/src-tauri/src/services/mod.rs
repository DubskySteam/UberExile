//! OS services. Each owns one concern and is unit-testable without a running app where possible.

pub mod main_window;
pub mod tray;

/// Window labels: must match `tauri.conf.json` and `capabilities/*.json`.
pub const MAIN_WINDOW: &str = "main";
