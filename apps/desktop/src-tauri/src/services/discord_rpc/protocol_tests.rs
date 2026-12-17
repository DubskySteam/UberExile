use super::*;

fn activity() -> DiscordActivity {
    DiscordActivity {
        details: Some("Strand (Lvl 83)".into()),
        state: None,
        start_ms: Some(1_700_000_000_999.0),
        large_image_key: "poe_logo".into(),
        large_text: "Path of Exile".into(),
        small_image_key: Some("logo".into()),
        small_text: Some("github.com/example/app".into()),
        buttons: vec![button("Visit website")],
    }
}

fn button(label: &str) -> DiscordButton {
    DiscordButton {
        label: label.into(),
        url: "https://example.com".into(),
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
                "assets": {
                    "large_image": "poe_logo",
                    "large_text": "Path of Exile",
                    "small_image": "logo",
                    "small_text": "github.com/example/app",
                },
                "buttons": [{ "label": "Visit website", "url": "https://example.com" }],
            } },
            "nonce": "7",
        })
    );
    let clear = set_activity_payload(42, None, 8);
    assert_eq!(clear["args"]["activity"], Value::Null);
}

#[test]
fn optional_parts_are_left_out() {
    let bare = DiscordActivity {
        start_ms: Some(f64::NAN),
        small_image_key: None,
        small_text: None,
        buttons: vec![],
        ..activity()
    };
    let json = activity_json(&bare);
    assert!(json.get("timestamps").is_none());
    assert!(json.get("buttons").is_none());
    assert_eq!(
        json["assets"],
        json!({ "large_image": "poe_logo", "large_text": "Path of Exile" })
    );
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
fn validates_buttons() {
    let with = |buttons: Vec<DiscordButton>| {
        validate_activity(&DiscordActivity {
            buttons,
            ..activity()
        })
    };
    assert!(with(vec![button("a"), button("b")]).is_ok());
    assert!(with(vec![button("a"), button("b"), button("c")]).is_err());
    assert!(with(vec![button(" ")]).is_err());
    assert!(with(vec![button(&"x".repeat(33))]).is_err());
    let http = DiscordButton {
        url: "http://example.com".into(),
        ..button("a")
    };
    assert!(with(vec![http]).is_err());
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
