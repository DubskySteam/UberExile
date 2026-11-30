//! Exe and install folder names per game. The table lives in the domain package
//! (`packages/domain/src/game/profiles.json`) so TS and Rust share one source; it is embedded at
//! compile time because `setup()` runs before any webview could send it.

use std::sync::LazyLock;

use serde::Deserialize;

use crate::types::GameId;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameProfile {
    /// Install folder name, the same for Steam (`steamapps/common/<folder>`) and standalone.
    pub install_folder: String,
    /// Every game exe starts with this, compared case-insensitively.
    pub exe_prefix: String,
    /// Exe names tried in an install folder, in launch order.
    pub exes: Vec<String>,
    /// Compatibility stubs next to the game (lower case). They are not the game and never launched.
    pub stub_exes: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct Profiles {
    poe1: GameProfile,
    poe2: GameProfile,
}

static PROFILES: LazyLock<Profiles> = LazyLock::new(|| {
    serde_json::from_str(include_str!(
        "../../../../packages/domain/src/game/profiles.json"
    ))
    .expect("packages/domain/src/game/profiles.json does not match GameProfile")
});

pub fn profile(game: GameId) -> &'static GameProfile {
    match game {
        GameId::Poe1 => &PROFILES.poe1,
        GameId::Poe2 => &PROFILES.poe2,
    }
}

/// Every game, for lookups that start from an exe or folder rather than a known game.
pub const ALL_GAMES: [GameId; 2] = [GameId::Poe1, GameId::Poe2];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn table_parses_and_keeps_the_known_names() {
        let poe1 = profile(GameId::Poe1);
        let poe2 = profile(GameId::Poe2);
        assert_eq!(poe1.install_folder, "Path of Exile");
        assert_eq!(poe2.install_folder, "Path of Exile 2");
        assert_eq!(
            poe1.exes.first().map(String::as_str),
            Some("PathOfExileSteam.exe")
        );
        assert!(poe1.stub_exes.iter().any(|s| s == "client.exe"));
    }

    #[test]
    fn stubs_are_lower_case_and_never_launchable() {
        for game in ALL_GAMES {
            let p = profile(game);
            for stub in &p.stub_exes {
                assert_eq!(stub, &stub.to_ascii_lowercase());
                assert!(!p.exes.iter().any(|e| e.eq_ignore_ascii_case(stub)));
            }
            for exe in &p.exes {
                let lower = exe.to_ascii_lowercase();
                assert!(lower.starts_with(&p.exe_prefix.to_ascii_lowercase()));
                assert!(lower.ends_with(".exe"));
            }
        }
    }
}
