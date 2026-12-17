use super::*;

fn activity(details: &str) -> DiscordActivity {
    DiscordActivity {
        details: Some(details.into()),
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
fn requests_coalesce_to_the_latest() {
    let shared = Shared::default();
    shared.request(Some("1087901895970005114".into()), Some(activity("Strand")));
    shared.request(Some("1087901895970005114".into()), Some(activity("Mesa")));
    let d = shared.desired.lock().unwrap();
    assert!(d.dirty);
    assert_eq!(d.activity, Some(activity("Mesa")));
    drop(d);
    shared.request(None, None);
    let d = shared.desired.lock().unwrap();
    assert_eq!(d.activity, None);
    assert_eq!(
        d.client_id, "1087901895970005114",
        "clear keeps the last id"
    );
}

#[test]
fn clearing_never_waits() {
    let now = Instant::now();
    let later = now + Duration::from_secs(30);
    assert_eq!(ready_at(now, false, Some(now), Some(later)), now);
}

#[test]
fn sending_waits_for_rate_limit_and_retry() {
    let now = Instant::now();
    assert_eq!(ready_at(now, true, None, None), now);
    assert_eq!(
        ready_at(now, true, Some(now), None),
        now + MIN_SEND_INTERVAL
    );
    let old = now.checked_sub(Duration::from_secs(10)).unwrap();
    assert_eq!(ready_at(now, true, Some(old), None), now);
    let retry = now + RETRY_INTERVAL;
    assert_eq!(ready_at(now, true, Some(now), Some(retry)), retry);
}
