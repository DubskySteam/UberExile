//! UberExile OS layer. Keep it thin: game/domain logic lives in TS (`packages/domain`).

mod commands;
mod error;
mod events;
mod game_profiles;
mod ipc;
mod project;
mod services;
mod types;

#[cfg(test)]
mod ci_paths;
#[cfg(test)]
mod identity;

use tauri::{Manager, WindowEvent};

pub fn run() {
    // First thing. A panic lands in the log once the log plugin is set up inside `run`; one before
    // that (while the builder is assembled) only reaches the default hook.
    services::diagnostics::install_panic_hook();
    let mut context = tauri::generate_context!();
    if services::smoke::enabled() {
        services::smoke::isolate(&mut context);
        services::smoke::start_watchdog();
    }
    let specta = ipc::builder();
    let invoke_handler = specta.invoke_handler();
    // Typed events are mounted from a plugin, not in `setup`: plugins are initialised before the
    // windows from the config are created, so a page's first command (the log tail, say) can't
    // emit an event before the registry exists. Emitting without it panics, which aborts the app.
    let events = tauri::plugin::Builder::<tauri::Wry>::new("uberexile-events")
        .setup(move |app, _api| {
            specta.mount_events(app);
            Ok(())
        })
        .build();

    tauri::Builder::default()
        // Must be registered first so a second launch only focuses the running instance.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            services::tray::show_main(app);
        }))
        .plugin(services::diagnostics::log_plugin())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(services::hotkeys::on_shortcut)
                .build(),
        )
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(events)
        // Managed on the builder, not in `setup`: the windows from the config are created
        // before `setup` runs, so their first commands can arrive while it is still running.
        .manage(services::overlay::OverlayHost::default())
        .manage(services::log_tail::LogTail::default())
        .manage(services::net_probe::NetProbe::default())
        .manage(services::game_window::GameWindowTracker::default())
        .manage(services::input::GameInput::default())
        .manage(services::hotkeys::HotkeyHost::default())
        .manage(services::discord_rpc::DiscordRpc::default())
        .invoke_handler(invoke_handler)
        .setup(|app| {
            // Created hidden: size it for the cursor's monitor at 16:9, then show it.
            services::main_window::init(app.handle());
            // 16:9 corner-only resize while the setting is on (TS sends the setting).
            services::aspect_lock::install(app.handle());
            let handle = app.handle();
            app.state::<services::overlay::OverlayHost>().start()?;
            app.state::<services::game_window::GameWindowTracker>()
                .start(handle.clone())?;
            app.state::<services::hotkeys::HotkeyHost>()
                .start(handle.clone())?;
            app.state::<services::discord_rpc::DiscordRpc>()
                .start(handle.clone())?;
            services::tray::init(handle)?;
            // Dev builds only, and only with UBEREXILE_KEYTRACE=1.
            #[cfg(all(windows, debug_assertions))]
            services::keytrace::start_if_enabled();
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == services::OVERLAY_WINDOW {
                match event {
                    WindowEvent::Focused(_) => {
                        services::overlay::schedule(window.app_handle(), false);
                        services::hotkeys::wake(window.app_handle());
                    }
                    WindowEvent::ScaleFactorChanged { .. } => {
                        services::overlay::schedule(window.app_handle(), true)
                    }
                    _ => {}
                }
            }
            // Closing the main window hides it; the app keeps running in the tray.
            if window.label() == services::MAIN_WINDOW
                && let WindowEvent::CloseRequested { api, .. } = event
            {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(context)
        .expect("error while running UberExile");
}
