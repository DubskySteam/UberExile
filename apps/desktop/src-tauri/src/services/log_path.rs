//! Client.txt auto-detection. Pure candidate list + a thin "first that exists" probe.
//! Order: the running game's `<exe dir>/logs/Client.txt`, then Steam libraries, then standalone
//! installs.

use std::path::{Path, PathBuf};

use crate::game_profiles::profile;
use crate::types::GameId;

/// Machine-specific roots the defaults are built from. Injected so the list is testable.
#[derive(Debug, Default, Clone)]
pub struct Roots {
    /// `Program Files (x86)` then `Program Files`, as present.
    pub program_files: Vec<PathBuf>,
    /// Steam library roots (each contains `steamapps/common`), default install first.
    pub steam_libraries: Vec<PathBuf>,
}

fn client_txt(install_dir: &Path) -> PathBuf {
    install_dir.join("logs").join("Client.txt")
}

/// Every place Client.txt may be, most specific first, without duplicates.
pub fn candidates(exe_path: Option<&str>, game: GameId, roots: &Roots) -> Vec<PathBuf> {
    let folder = profile(game).install_folder.as_str();
    let mut out: Vec<PathBuf> = Vec::new();
    if let Some(dir) = exe_path
        .filter(|p| !p.trim().is_empty())
        .and_then(|p| Path::new(p).parent())
    {
        out.push(client_txt(dir));
    }
    for lib in &roots.steam_libraries {
        out.push(client_txt(
            &lib.join("steamapps").join("common").join(folder),
        ));
    }
    for pf in &roots.program_files {
        out.push(client_txt(&pf.join("Grinding Gear Games").join(folder)));
    }
    let mut seen = std::collections::HashSet::new();
    out.retain(|p| seen.insert(p.to_string_lossy().to_ascii_lowercase()));
    out
}

/// Extracts library roots from Steam's `steamapps/libraryfolders.vdf` (`"path"  "D:\\Lib"`).
pub fn parse_library_folders(vdf: &str) -> Vec<PathBuf> {
    vdf.lines()
        .filter_map(|line| {
            let rest = line.trim().strip_prefix("\"path\"")?.trim();
            let value = rest.strip_prefix('"')?.strip_suffix('"')?;
            (!value.is_empty()).then(|| PathBuf::from(value.replace("\\\\", "\\")))
        })
        .collect()
}

/// Steam install dirs to probe: the registry `SteamPath` first, then `<Program Files>/Steam`,
/// deduped case-insensitively (Steam stores the registry value lowercase with `/`).
pub fn steam_install_dirs(registry: Option<PathBuf>, program_files: &[PathBuf]) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = registry.into_iter().collect();
    out.extend(program_files.iter().map(|pf| pf.join("Steam")));
    let mut seen = std::collections::HashSet::new();
    out.retain(|p| seen.insert(path_key(p)));
    out
}

fn path_key(p: &Path) -> String {
    p.to_string_lossy()
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_ascii_lowercase()
}

/// Cleans a raw `SteamPath` registry value (`c:/games/steam`): `None` if blank.
pub fn normalize_steam_path(raw: &str) -> Option<PathBuf> {
    let s = raw.trim_matches(|c: char| c == '\0' || c.is_whitespace());
    (!s.is_empty()).then(|| PathBuf::from(s.replace('/', "\\")))
}

/// `HKCU\Software\Valve\Steam\SteamPath`, so Steam outside Program Files is found too.
#[cfg(windows)]
fn registry_steam_path() -> Option<PathBuf> {
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{HKEY_CURRENT_USER, RRF_RT_REG_SZ, RegGetValueW};
    use windows::core::w;

    let mut buf = [0u16; 1024];
    let mut size = u32::try_from(std::mem::size_of_val(&buf)).ok()?;
    // SAFETY: buf/size describe a valid writable buffer; the key and value names are static.
    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            w!(r"Software\Valve\Steam"),
            w!("SteamPath"),
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr().cast()),
            Some(&mut size),
        )
    };
    if status != ERROR_SUCCESS {
        return None;
    }
    let len = (size as usize / 2).min(buf.len());
    normalize_steam_path(&String::from_utf16_lossy(&buf[..len]))
}

#[cfg(not(windows))]
fn registry_steam_path() -> Option<PathBuf> {
    None
}

/// Roots for this machine: env-based Program Files + Steam installs (registry, then Program
/// Files) and their libraries.
pub fn system_roots() -> Roots {
    let program_files: Vec<PathBuf> = ["ProgramFiles(x86)", "ProgramFiles"]
        .iter()
        .filter_map(|k| std::env::var_os(k).map(PathBuf::from))
        .collect();
    let mut steam_libraries = Vec::new();
    for steam in steam_install_dirs(registry_steam_path(), &program_files) {
        if !steam.is_dir() {
            continue;
        }
        let vdf = steam.join("steamapps").join("libraryfolders.vdf");
        steam_libraries.push(steam);
        if let Ok(text) = std::fs::read_to_string(vdf) {
            steam_libraries.extend(parse_library_folders(&text));
        }
    }
    Roots {
        program_files,
        steam_libraries,
    }
}

/// First candidate that exists on disk.
pub fn detect(exe_path: Option<&str>, game: GameId) -> Option<String> {
    candidates(exe_path, game, &system_roots())
        .into_iter()
        .find(|p| p.is_file())
        .map(|p| p.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn roots() -> Roots {
        Roots {
            program_files: vec![
                PathBuf::from(r"C:\Program Files (x86)"),
                PathBuf::from(r"C:\Program Files"),
            ],
            steam_libraries: vec![
                PathBuf::from(r"C:\Program Files (x86)\Steam"),
                PathBuf::from(r"D:\SteamLibrary"),
            ],
        }
    }

    fn strs(v: Vec<PathBuf>) -> Vec<String> {
        v.into_iter()
            .map(|p| p.to_string_lossy().into_owned())
            .collect()
    }

    #[cfg(windows)]
    #[test]
    fn exe_dir_first_then_steam_then_standalone() {
        let exe = r"E:\Games\Path of Exile\PathOfExile.exe";
        assert_eq!(
            strs(candidates(Some(exe), GameId::Poe1, &roots())),
            vec![
                r"E:\Games\Path of Exile\logs\Client.txt",
                r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile\logs\Client.txt",
                r"D:\SteamLibrary\steamapps\common\Path of Exile\logs\Client.txt",
                r"C:\Program Files (x86)\Grinding Gear Games\Path of Exile\logs\Client.txt",
                r"C:\Program Files\Grinding Gear Games\Path of Exile\logs\Client.txt",
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn poe2_uses_its_folder_and_dedupes_exe_dir() {
        let exe = r"D:\SteamLibrary\steamapps\common\Path of Exile 2\PathOfExileSteam.exe";
        let c = strs(candidates(Some(exe), GameId::Poe2, &roots()));
        assert_eq!(
            c[0],
            r"D:\SteamLibrary\steamapps\common\Path of Exile 2\logs\Client.txt"
        );
        assert_eq!(
            c.len(),
            4,
            "exe dir equals a Steam candidate, so it appears once: {c:?}"
        );
        assert!(c.iter().all(|p| p.contains(r"\Path of Exile 2\")));
    }

    #[test]
    fn no_exe_or_blank_exe_gives_defaults_only() {
        assert_eq!(candidates(None, GameId::Poe1, &roots()).len(), 4);
        assert_eq!(candidates(Some("  "), GameId::Poe1, &roots()).len(), 4);
        assert!(candidates(None, GameId::Poe1, &Roots::default()).is_empty());
    }

    #[test]
    fn parses_steam_library_folders() {
        let vdf = r#""libraryfolders"
{
	"0"
	{
		"path"		"C:\\Program Files (x86)\\Steam"
		"label"		""
	}
	"1"
	{
		"path"		"D:\\SteamLibrary"
	}
}"#;
        assert_eq!(
            parse_library_folders(vdf),
            vec![
                PathBuf::from(r"C:\Program Files (x86)\Steam"),
                PathBuf::from(r"D:\SteamLibrary")
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn registry_steam_dir_first_and_deduped_with_program_files() {
        let pf = vec![
            PathBuf::from(r"C:\Program Files (x86)"),
            PathBuf::from(r"C:\Program Files"),
        ];
        let reg = normalize_steam_path("d:/steam");
        assert_eq!(
            strs(steam_install_dirs(reg, &pf)),
            vec![
                r"d:\steam",
                r"C:\Program Files (x86)\Steam",
                r"C:\Program Files\Steam"
            ]
        );
        let same = normalize_steam_path("c:/program files (x86)/steam/");
        assert_eq!(steam_install_dirs(same, &pf).len(), 2);
        assert_eq!(steam_install_dirs(None, &pf).len(), 2);
    }

    #[test]
    fn normalizes_registry_value() {
        assert_eq!(normalize_steam_path("  \0"), None);
        assert_eq!(normalize_steam_path(""), None);
        assert!(normalize_steam_path("d:/steam\0").is_some());
    }

    #[test]
    fn detect_finds_existing_exe_dir_log() {
        let dir = std::env::temp_dir().join(format!("uberexile-logpath-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("logs")).unwrap();
        std::fs::write(dir.join("logs").join("Client.txt"), "").unwrap();
        let exe = dir.join("PathOfExile.exe");
        let found = detect(exe.to_str(), GameId::Poe1);
        std::fs::remove_dir_all(&dir).ok();
        assert_eq!(found, Some(client_txt(&dir).to_string_lossy().into_owned()));
    }
}
