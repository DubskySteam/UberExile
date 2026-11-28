//! Install identity. Existing installs only upgrade in place, and keep their settings in
//! `%APPDATA%\app.uberexile.desktop`, while these values stay exactly as shipped in 0.6.0. Changing
//! one breaks updates for every user: don't, unless the change ships with a migration path.

use serde_json::Value;

const CONF: &str = include_str!("../tauri.conf.json");
const CARGO: &str = include_str!("../Cargo.toml");

const IDENTIFIER: &str = "app.uberexile.desktop";
const PRODUCT_NAME: &str = "UberExile";
const PUBLISHER: &str = "UberExile";
const NSIS_INSTALL_MODE: &str = "currentUser";
const UPDATER_INSTALL_MODE: &str = "passive";
const UPDATER_PUBKEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEZBOEQwN0RDNjU1M0UwMTYKUldRVzRGTmwzQWVOK3VxRDZzeFhxU3YwT2NJVTRhb3VudHZrUmRUTDcwcjArd0NITmVFN29LTUoK";

fn conf() -> Value {
    serde_json::from_str(CONF).expect("tauri.conf.json is valid JSON")
}

fn str_at<'a>(v: &'a Value, path: &[&str]) -> &'a str {
    path.iter()
        .fold(v, |v, k| &v[*k])
        .as_str()
        .unwrap_or_else(|| panic!("tauri.conf.json: missing {}", path.join(".")))
}

#[test]
fn app_identity_is_unchanged() {
    let c = conf();
    assert_eq!(str_at(&c, &["identifier"]), IDENTIFIER);
    assert_eq!(str_at(&c, &["productName"]), PRODUCT_NAME);
    assert_eq!(str_at(&c, &["bundle", "publisher"]), PUBLISHER);
    assert_eq!(
        str_at(&c, &["bundle", "windows", "nsis", "installMode"]),
        NSIS_INSTALL_MODE
    );
}

#[test]
fn updater_trust_is_unchanged() {
    let c = conf();
    assert_eq!(
        str_at(&c, &["plugins", "updater", "pubkey"]),
        UPDATER_PUBKEY
    );
    assert_eq!(
        str_at(&c, &["plugins", "updater", "windows", "installMode"]),
        UPDATER_INSTALL_MODE
    );
    let endpoints = c["plugins"]["updater"]["endpoints"]
        .as_array()
        .expect("updater endpoints");
    assert!(!endpoints.is_empty(), "at least one updater endpoint");
    for e in endpoints {
        let url = e.as_str().expect("endpoint is a string");
        assert!(url.starts_with("https://"), "endpoint must be https: {url}");
        assert!(
            url.ends_with("/latest.json"),
            "endpoint must serve latest.json: {url}"
        );
    }
}

#[test]
fn crate_and_binary_names_are_unchanged() {
    // The NSIS installer and the updater look for `uberexile.exe`; the lib name avoids a clash.
    assert!(CARGO.contains("\nname = \"uberexile\"\n"), "package name");
    assert!(CARGO.contains("\nname = \"uberexile_lib\"\n"), "lib name");
    assert_eq!(env!("CARGO_PKG_NAME"), "uberexile");
}

#[test]
fn version_matches_tauri_conf() {
    assert_eq!(str_at(&conf(), &["version"]), env!("CARGO_PKG_VERSION"));
}
