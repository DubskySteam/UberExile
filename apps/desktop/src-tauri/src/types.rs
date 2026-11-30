//! Plain data types shared by several services and events (not events themselves).

use serde::{Deserialize, Serialize};
use specta::Type;

/// Mirrors the domain `GameId` ('poe1' | 'poe2').
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum GameId {
    Poe1,
    Poe2,
}

/// Client area in physical screen pixels (tao makes the process per-monitor DPI aware).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ClientRect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}
