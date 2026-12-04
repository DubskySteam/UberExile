//! Every Rust → TS event. Register new ones in `ipc.rs` (`collect_events!`), then `pnpm gen:bindings`.
//! Convention: every IPC struct has `#[serde(rename_all = "camelCase")]`.
//! TS listens via `events.<camelCaseName>.listen(...)` from `@/core/ipc`.

use serde::{Deserialize, Serialize};
use specta::Type;
use tauri_specta::Event;

use crate::types::{ClientRect, GameId};

/// New complete lines appended to Client.txt since the last poll (batched, in file order).
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct LogLines {
    pub lines: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub enum LogTailStatus {
    Stopped,
    Watching,
    /// The tail runs but the file does not exist (yet); it is picked up once it appears.
    Missing,
    Error,
}

/// Log tail state. Emitted only on change; also returned by `log_tail_status`.
/// `error` is set only while `state` is `error`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct LogTailState {
    pub state: LogTailStatus,
    pub path: Option<String>,
    pub error: Option<String>,
}

impl LogTailState {
    pub const STOPPED: Self = Self {
        state: LogTailStatus::Stopped,
        path: None,
        error: None,
    };
}

/// Emitted whenever the overlay window is actually shown or hidden (the overlay host decides).
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct OverlayVisibility {
    pub visible: bool,
}

/// A left click landed outside every overlay widget while the click watch runs
/// (`overlay_watch_clicks`). Screen px.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct OverlayClickOutside {
    pub x: i32,
    pub y: i32,
}

/// A registered hotkey was pressed while the game or overlay was in front.
/// `accelerator` is exactly the string TS passed to `hotkeys_set_bindings`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyPressed {
    pub accelerator: String,
}

/// The main key of a registered hotkey was let go (sent for every press, whatever is in front,
/// so a hold always ends). `accelerator` is exactly the string TS passed to `hotkeys_set_bindings`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyReleased {
    pub accelerator: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub enum GameWindowStatus {
    NotRunning,
    Background,
    Focused,
}

/// Emitted only when something changes. `clientRect` is null while not running or minimized.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct GameWindow {
    pub state: GameWindowStatus,
    pub game: Option<GameId>,
    pub client_rect: Option<ClientRect>,
    pub exe_path: Option<String>,
}

impl GameWindow {
    pub const NOT_RUNNING: Self = Self {
        state: GameWindowStatus::NotRunning,
        game: None,
        client_rect: None,
        exe_path: None,
    };
}

impl Default for GameWindow {
    fn default() -> Self {
        Self::NOT_RUNNING
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub enum DiscordRpcState {
    /// No presence requested (feature off, game closed, or cleared).
    Off,
    Connecting,
    Connected,
    /// No Discord pipe, or the connection broke; retried while a presence is wanted.
    DiscordNotRunning,
    /// Discord refused (e.g. invalid application id) or the platform is unsupported.
    Error,
}

/// Discord presence connection. Emitted only on change; `message` explains errors.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct DiscordRpcStatus {
    pub state: DiscordRpcState,
    pub message: Option<String>,
}

impl DiscordRpcStatus {
    pub const OFF: Self = Self {
        state: DiscordRpcState::Off,
        message: None,
    };
}

/// One latency probe of a net probe run. `rtt_ms` None = no reply within the timeout.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct NetProbeSample {
    pub run: u32,
    pub seq: u32,
    pub rtt_ms: Option<u32>,
}

/// A net probe run ended: `completed` = every probe ran, false = stopped early.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct NetProbeDone {
    pub run: u32,
    pub completed: bool,
}
