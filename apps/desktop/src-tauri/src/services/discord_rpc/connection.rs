//! One handshaken Discord RPC connection over any byte stream (the pipe in production, a fake in
//! tests). Request/response only: every write waits for its reply.

use std::io::{self, Read, Write};

use serde_json::Value;

use super::protocol::{
    DiscordActivity, OP_CLOSE, OP_FRAME, OP_HANDSHAKE, OP_PING, OP_PONG, close_message,
    handshake_payload, is_ready, read_frame, reply_error, set_activity_payload, write_frame,
};

/// Frames to skip (pings, stray pongs) before giving up on a reply.
const MAX_SKIPPED_FRAMES: usize = 8;

#[derive(Debug)]
pub enum RpcError {
    /// The stream broke (Discord quit or restarted). Reconnect later.
    Io(io::Error),
    /// Discord closed the connection, e.g. "Invalid Client ID".
    Closed(String),
    /// Discord answered with an error; the connection is still usable.
    Rejected(String),
}

impl From<io::Error> for RpcError {
    fn from(e: io::Error) -> Self {
        Self::Io(e)
    }
}

impl std::fmt::Display for RpcError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Io(e) => write!(f, "{e}"),
            Self::Closed(m) | Self::Rejected(m) => f.write_str(m),
        }
    }
}

pub struct Connection<S> {
    stream: S,
    nonce: u64,
}

impl<S: Read + Write> Connection<S> {
    pub fn handshake(mut stream: S, client_id: &str) -> Result<Self, RpcError> {
        write_frame(&mut stream, OP_HANDSHAKE, &handshake_payload(client_id))?;
        let mut conn = Self { stream, nonce: 0 };
        let reply = conn.read_reply()?;
        if is_ready(&reply) {
            Ok(conn)
        } else {
            Err(RpcError::Closed(format!(
                "unexpected handshake reply: {reply}"
            )))
        }
    }

    /// `None` clears the presence.
    pub fn set_activity(
        &mut self,
        pid: u32,
        activity: Option<&DiscordActivity>,
    ) -> Result<(), RpcError> {
        self.nonce += 1;
        let payload = set_activity_payload(pid, activity, self.nonce);
        write_frame(&mut self.stream, OP_FRAME, &payload)?;
        let reply = self.read_reply()?;
        match reply_error(&reply) {
            Some(message) => Err(RpcError::Rejected(message)),
            None => Ok(()),
        }
    }

    /// Next FRAME; answers PINGs on the way and turns CLOSE into an error.
    fn read_reply(&mut self) -> Result<Value, RpcError> {
        for _ in 0..MAX_SKIPPED_FRAMES {
            let (op, payload) = read_frame(&mut self.stream)?;
            match op {
                OP_FRAME => return Ok(payload),
                OP_CLOSE => return Err(RpcError::Closed(close_message(&payload))),
                OP_PING => write_frame(&mut self.stream, OP_PONG, &payload)?,
                _ => {}
            }
        }
        Err(RpcError::Io(io::Error::new(
            io::ErrorKind::InvalidData,
            "no reply from Discord",
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::discord_rpc::protocol::encode_frame;
    use serde_json::json;
    use std::io::Cursor;

    /// Scripted Discord: reads come from `replies`, writes are recorded.
    struct FakePipe {
        replies: Cursor<Vec<u8>>,
        written: Vec<u8>,
    }

    impl FakePipe {
        fn new(frames: &[(u32, Value)]) -> Self {
            let bytes = frames.iter().flat_map(|(op, v)| encode_frame(*op, v));
            Self {
                replies: Cursor::new(bytes.collect()),
                written: Vec::new(),
            }
        }

        fn sent(&self) -> Vec<(u32, Value)> {
            let mut r = self.written.as_slice();
            let mut out = Vec::new();
            while !r.is_empty() {
                out.push(read_frame(&mut r).unwrap());
            }
            out
        }
    }

    impl Read for FakePipe {
        fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
            self.replies.read(buf)
        }
    }

    impl Write for FakePipe {
        fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
            self.written.write(buf)
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    fn ready() -> (u32, Value) {
        (OP_FRAME, json!({ "cmd": "DISPATCH", "evt": "READY" }))
    }

    fn activity() -> DiscordActivity {
        DiscordActivity {
            details: Some("Strand".into()),
            state: None,
            start_ms: None,
            large_image_key: "poe_logo".into(),
            large_text: "Path of Exile".into(),
            small_image_key: Some("logo".into()),
            small_text: None,
            buttons: vec![],
        }
    }

    #[test]
    fn handshake_then_activity_answering_a_ping() {
        let ok = (OP_FRAME, json!({ "cmd": "SET_ACTIVITY", "evt": null }));
        let pipe = FakePipe::new(&[ready(), (OP_PING, json!({ "n": 1 })), ok]);
        let mut conn = Connection::handshake(pipe, "1087901895970005114").unwrap();
        conn.set_activity(9, Some(&activity())).unwrap();
        let sent = conn.stream.sent();
        assert_eq!(sent[0].0, OP_HANDSHAKE);
        assert_eq!(sent[1].0, OP_FRAME);
        assert_eq!(sent[1].1["nonce"], "1");
        assert_eq!(sent[2], (OP_PONG, json!({ "n": 1 })));
    }

    #[test]
    fn invalid_client_id_closes() {
        let close = (
            OP_CLOSE,
            json!({ "code": 4000, "message": "Invalid Client ID" }),
        );
        let err = Connection::handshake(FakePipe::new(&[close]), "1")
            .err()
            .unwrap();
        assert!(matches!(err, RpcError::Closed(m) if m == "Invalid Client ID"));
    }

    #[test]
    fn error_reply_is_rejected_and_eof_is_io() {
        let err = (
            OP_FRAME,
            json!({ "evt": "ERROR", "data": { "message": "bad" } }),
        );
        let mut conn = Connection::handshake(FakePipe::new(&[ready(), err]), "1").unwrap();
        let e = conn.set_activity(9, Some(&activity())).unwrap_err();
        assert!(matches!(e, RpcError::Rejected(m) if m == "bad"));
        let e = conn.set_activity(9, None).unwrap_err();
        assert!(matches!(e, RpcError::Io(_)));
    }
}
