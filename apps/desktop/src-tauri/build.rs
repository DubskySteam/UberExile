fn main() {
    // Embed the app manifest via linker args (applies to ALL targets, including `cargo test`
    // binaries). Tauri's default only embeds it into the bin, so test executables fail with
    // STATUS_ENTRYPOINT_NOT_FOUND (missing Common-Controls v6) on Windows.
    let target_msvc = std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc");
    let attrs = if target_msvc {
        embed_windows_manifest();
        tauri_build::Attributes::new()
            .windows_attributes(tauri_build::WindowsAttributes::new_without_app_manifest())
    } else {
        tauri_build::Attributes::new()
    };
    tauri_build::try_build(attrs).expect("failed to run tauri-build");
}

fn embed_windows_manifest() {
    let manifest = std::env::current_dir()
        .expect("cwd")
        .join("windows-app-manifest.xml");
    println!("cargo:rerun-if-changed={}", manifest.display());
    println!("cargo:rustc-link-arg=/MANIFEST:EMBED");
    println!("cargo:rustc-link-arg=/MANIFESTINPUT:{}", manifest.display());
    println!("cargo:rustc-link-arg=/WX");
}
