//! CI skips the Rust job when no file the Rust build reads has changed. The list of those files is
//! `RUST_PATHS` in `.github/workflows/ci.yml`; this test fails when Rust starts reading a file
//! from outside `src-tauri` that the list doesn't name, so the skip never hides a broken build.

use std::path::{Component, Path, PathBuf};

const MANIFEST_DIR: &str = env!("CARGO_MANIFEST_DIR");
const CI: &str = include_str!("../../../../.github/workflows/ci.yml");

/// Paths in `include_str!` / `include_bytes!` calls, resolved against the file they are in.
fn included_files(dir: &Path, out: &mut Vec<PathBuf>) {
    for entry in std::fs::read_dir(dir).expect("read src") {
        let path = entry.expect("dir entry").path();
        if path.is_dir() {
            included_files(&path, out);
            continue;
        }
        if path.extension().is_none_or(|e| e != "rs") {
            continue;
        }
        let text = std::fs::read_to_string(&path).expect("read source");
        for macro_name in ["include_str!(", "include_bytes!("] {
            for (at, _) in text.match_indices(macro_name) {
                let rest = &text[at + macro_name.len()..];
                let Some(open) = rest.find('"') else { continue };
                let Some(len) = rest[open + 1..].find('"') else {
                    continue;
                };
                let parent = path.parent().expect("file has a folder");
                out.push(normalize(&parent.join(&rest[open + 1..open + 1 + len])));
            }
        }
    }
}

fn normalize(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for c in path.components() {
        match c {
            Component::ParentDir => {
                out.pop();
            }
            Component::CurDir => {}
            c => out.push(c),
        }
    }
    out
}

#[test]
fn every_file_rust_reads_from_outside_src_tauri_is_in_the_ci_path_list() {
    let crate_dir = normalize(Path::new(MANIFEST_DIR));
    let repo = crate_dir
        .ancestors()
        .nth(3)
        .expect("repo root")
        .to_path_buf();
    let mut files = Vec::new();
    included_files(&crate_dir.join("src"), &mut files);
    assert!(!files.is_empty(), "found no include_str! at all");
    for file in files.iter().filter(|f| !f.starts_with(&crate_dir)) {
        let rel = file
            .strip_prefix(&repo)
            .expect("inside the repo")
            .to_string_lossy()
            .replace('\\', "/");
        let pattern = format!("^{}$", rel.replace('.', "\\."));
        assert!(
            CI.lines().any(|l| l.trim() == pattern),
            "Rust reads {rel}, but RUST_PATHS in .github/workflows/ci.yml doesn't list it: add `{pattern}`"
        );
    }
}
