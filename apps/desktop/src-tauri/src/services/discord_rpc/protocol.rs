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
}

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
    ];
    for (name, text) in texts {
        if let Some(t) = text
            && !(2..=TEXT_MAX).contains(&t.chars().count())
        {
            return Err(format!("{name} must be 2-{TEXT_MAX} characters"));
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
    obj.insert(
        "assets".into(),
        json!({ "large_image": a.large_image_key, "large_text": a.large_text }),
    );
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
mod tests {
    use super::*;

    pub fn activity() -> DiscordActivity {
        DiscordActivity {
            details: Some("Strand (Lvl 83)".into()),
            state: None,
            start_ms: Some(1_700_000_000_999.0),
            large_image_key: "logo".into(),
            large_text: "Path of Exile".into(),
        }
    }

    #[test]
    fn frame_round_trip() {
        let payload = json!({ "a": 1 });
        let bytes = encode_frame(OP_FRAME, &payload);
        assert_eq!(&bytes[..4], &1u32.to_le_bytes());
        assert_eq!(&bytes[4..8], &7u32.to_le_bytes());
        let (op, value) = read_frame(&mut bytes.as_slice()).unwrap();
        assert_eq!((op, value), (OP_FRAME, payload));
    }

    #[test]
    fn rejects_oversized_and_truncated_frames() {
        let mut huge = Vec::from(1u32.to_le_bytes());
        huge.extend_from_slice(&(MAX_FRAME_LEN + 1).to_le_bytes());
        assert!(read_frame(&mut huge.as_slice()).is_err());
        let short = encode_frame(OP_FRAME, &json!({ "a": 1 }));
        assert!(read_frame(&mut &short[..10]).is_err());
    }

    #[test]
    fn handshake_and_activity_payloads() {
        assert_eq!(
            handshake_payload("1087901895970005114"),
            json!({ "v": 1, "client_id": "1087901895970005114" })
        );
        let set = set_activity_payload(42, Some(&activity()), 7);
        assert_eq!(
            set,
            json!({
                "cmd": "SET_ACTIVITY",
                "args": { "pid": 42, "activity": {
                    "details": "Strand (Lvl 83)",
                    "timestamps": { "start": 1_700_000_000 },
                    "assets": { "large_image": "logo", "large_text": "Path of Exile" },
                } },
                "nonce": "7",
            })
        );
        let clear = set_activity_payload(42, None, 8);
        assert_eq!(clear["args"]["activity"], Value::Null);
    }

    #[test]
    fn bad_timestamps_are_left_out() {
        let a = DiscordActivity {
            start_ms: Some(f64::NAN),
            ..activity()
        };
        assert!(activity_json(&a).get("timestamps").is_none());
    }

    #[test]
    fn validates_ids_and_texts() {
        assert!(is_valid_client_id("1087901895970005114"));
        assert!(!is_valid_client_id("123"));
        assert!(!is_valid_client_id("10879018959700051x4"));
        assert!(validate_activity(&activity()).is_ok());
        let long = DiscordActivity {
            state: Some("x".repeat(129)),
            ..activity()
        };
        assert!(validate_activity(&long).is_err());
        let short = DiscordActivity {
            details: Some("x".into()),
            ..activity()
        };
        assert!(validate_activity(&short).is_err());
    }

    #[test]
    fn reads_replies() {
        assert!(is_ready(&json!({ "cmd": "DISPATCH", "evt": "READY" })));
        assert_eq!(reply_error(&json!({ "evt": null })), None);
        let err = json!({ "evt": "ERROR", "data": { "code": 4000, "message": "bad" } });
        assert_eq!(reply_error(&err).as_deref(), Some("bad"));
        let close = json!({ "code": 4000, "message": "Invalid Client ID" });
        assert_eq!(close_message(&close), "Invalid Client ID");
    }
}
