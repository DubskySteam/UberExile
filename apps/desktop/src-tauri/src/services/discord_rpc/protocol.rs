//! Discord local RPC framing and payloads. Pure: no I/O beyond `Read`/`Write`.
//! Discord doesn't document this protocol; it follows the community client libraries:
//! a frame is `u32 LE opcode` + `u32 LE length` + UTF-8 JSON.

use std::io::{self, Read, Write};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};
use specta::Type;

pub const OP_HANDSHAKE: u32 = 0;
pub const OP_FRAME: u32 = 1;
pub const OP_CLOSE: u32 = 2;
pub const OP_PING: u32 = 3;
pub const OP_PONG: u32 = 4;

/// Replies are small; anything bigger means we are out of sync with the stream.
const MAX_FRAME_LEN: u32 = 64 * 1024;
/// Discord's limit for activity strings (unclear whether it counts characters or bytes).
const TEXT_MAX: usize = 128;

/// Presence built in TS (`@uberexile/domain/presence`, `PresenceActivity`). `None` = line hidden.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct DiscordActivity {
    pub details: Option<String>,
    pub state: Option<String>,
    /// Unix ms the "elapsed" timer counts from.
    pub start_ms: Option<f64>,
    pub large_image_key: String,
    pub large_text: String,
    /// Art asset Discord draws as a circle on the large image's bottom-right corner; `None` = none.
    pub small_image_key: Option<String>,
    /// Hover text of the small image; `None` = none.
    pub small_text: Option<String>,
    /// Link buttons under the presence (at most 2).
    pub buttons: Vec<DiscordButton>,
}

/// A link button under the presence; Discord opens `url` for whoever clicks it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
pub struct DiscordButton {
    pub label: String,
    pub url: String,
}

/// Discord's limits for buttons (from the community client libraries).
const BUTTONS_MAX: usize = 2;
const BUTTON_LABEL_MAX: usize = 32;
const BUTTON_URL_MAX: usize = 512;

/// Discord application ids are snowflakes: 17-20 decimal digits.
pub fn is_valid_client_id(id: &str) -> bool {
    (17..=20).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_digit())
}

pub fn validate_activity(a: &DiscordActivity) -> Result<(), String> {
    let texts = [
        ("details", a.details.as_deref()),
        ("state", a.state.as_deref()),
        ("largeImageKey", Some(a.large_image_key.as_str())),
        ("largeText", Some(a.large_text.as_str())),
        ("smallImageKey", a.small_image_key.as_deref()),
        ("smallText", a.small_text.as_deref()),
    ];
    for (name, text) in texts {
        if let Some(t) = text
            && !(2..=TEXT_MAX).contains(&t.chars().count())
        {
            return Err(format!("{name} must be 2-{TEXT_MAX} characters"));
        }
    }
    if a.buttons.len() > BUTTONS_MAX {
        return Err(format!("at most {BUTTONS_MAX} buttons"));
    }
    for b in &a.buttons {
        if !(1..=BUTTON_LABEL_MAX).contains(&b.label.trim().chars().count()) {
            return Err(format!(
                "button label must be 1-{BUTTON_LABEL_MAX} characters"
            ));
        }
        if !b.url.starts_with("https://") || b.url.len() > BUTTON_URL_MAX {
            return Err(format!(
                "button url must be https and at most {BUTTON_URL_MAX} bytes"
            ));
        }
    }
    Ok(())
}

pub fn encode_frame(op: u32, payload: &Value) -> Vec<u8> {
    let body = payload.to_string().into_bytes();
    let len = u32::try_from(body.len()).unwrap_or(u32::MAX);
    let mut out = Vec::with_capacity(8 + body.len());
    out.extend_from_slice(&op.to_le_bytes());
    out.extend_from_slice(&len.to_le_bytes());
    out.extend_from_slice(&body);
    out
}

/// `(opcode, body length)`.
pub fn decode_header(h: [u8; 8]) -> (u32, u32) {
    let op = u32::from_le_bytes([h[0], h[1], h[2], h[3]]);
    let len = u32::from_le_bytes([h[4], h[5], h[6], h[7]]);
    (op, len)
}

pub fn write_frame(w: &mut impl Write, op: u32, payload: &Value) -> io::Result<()> {
    w.write_all(&encode_frame(op, payload))?;
    w.flush()
}

pub fn read_frame(r: &mut impl Read) -> io::Result<(u32, Value)> {
    let mut header = [0u8; 8];
    r.read_exact(&mut header)?;
    let (op, len) = decode_header(header);
    if len > MAX_FRAME_LEN {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("Discord frame too large: {len} bytes"),
        ));
    }
    let mut body = vec![0u8; len as usize];
    r.read_exact(&mut body)?;
    let value =
        serde_json::from_slice(&body).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    Ok((op, value))
}

pub fn handshake_payload(client_id: &str) -> Value {
    json!({ "v": 1, "client_id": client_id })
}

/// `activity: None` clears the presence.
pub fn set_activity_payload(pid: u32, activity: Option<&DiscordActivity>, nonce: u64) -> Value {
    json!({
        "cmd": "SET_ACTIVITY",
        "args": { "pid": pid, "activity": activity.map(activity_json) },
        "nonce": nonce.to_string(),
    })
}

fn activity_json(a: &DiscordActivity) -> Value {
    let mut obj = Map::new();
    if let Some(d) = &a.details {
        obj.insert("details".into(), d.as_str().into());
    }
    if let Some(s) = &a.state {
        obj.insert("state".into(), s.as_str().into());
    }
    // Seconds, like the official discord-rpc library sends (we haven't checked whether ms work too).
    if let Some(ms) = a.start_ms.filter(|ms| ms.is_finite() && *ms > 0.0) {
        obj.insert(
            "timestamps".into(),
            json!({ "start": (ms / 1000.0).floor() as i64 }),
        );
    }
    let mut assets = json!({ "large_image": a.large_image_key, "large_text": a.large_text });
    if let Some(k) = &a.small_image_key {
        assets["small_image"] = k.as_str().into();
    }
    if let Some(t) = &a.small_text {
        assets["small_text"] = t.as_str().into();
    }
    obj.insert("assets".into(), assets);
    if !a.buttons.is_empty() {
        obj.insert(
            "buttons".into(),
            a.buttons
                .iter()
                .map(|b| json!({ "label": b.label, "url": b.url }))
                .collect(),
        );
    }
    Value::Object(obj)
}

pub fn is_ready(reply: &Value) -> bool {
    reply.get("evt").and_then(Value::as_str) == Some("READY")
}

/// `Some(message)` if Discord answered a command with `evt: "ERROR"`.
pub fn reply_error(reply: &Value) -> Option<String> {
    if reply.get("evt").and_then(Value::as_str) != Some("ERROR") {
        return None;
    }
    let msg = reply.pointer("/data/message").and_then(Value::as_str);
    Some(msg.unwrap_or("Discord rejected the request").to_owned())
}

/// Text of a CLOSE frame, e.g. `{"code":4000,"message":"Invalid Client ID"}`.
pub fn close_message(payload: &Value) -> String {
    match payload.get("message").and_then(Value::as_str) {
        Some(m) => m.to_owned(),
        None => format!("Discord closed the connection ({payload})"),
    }
}

#[cfg(test)]
#[path = "protocol_tests.rs"]
mod tests;
