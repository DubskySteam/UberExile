//! UberExile OS layer. Keep it thin: game/domain logic lives in TS (`packages/domain`).

mod commands;
mod error;
mod events;
mod game_profiles;
mod ipc;
mod services;
mod types;

#[cfg(test)]
mod identity;

use tauri::{Manager, WindowEvent};

pub fn run() {
    let specta = ipc::builder();

    tauri::Builder::default()
        // Must be registered first so a second launch only focuses the running instance.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            services::tray::show_main(app);
        }))
        .plugin(tauri_plugin_log::Builder::new().build())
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
        .invoke_handler(specta.invoke_handler())
        .setup(move |app| {
            specta.mount_events(app);
            // Created hidden: size it for the cursor's monitor at 16:9, then show it.
            services::main_window::init(app.handle());
            // 16:9 corner-only resize while the setting is on (TS sends the setting).
            services::aspect_lock::install(app.handle());
            let overlay = services::overlay::OverlayHost::default();
            overlay.start()?;
            app.manage(overlay);
            app.manage(services::log_tail::LogTail::default());
            app.manage(services::net_probe::NetProbe::default());
            let tracker = services::game_window::GameWindowTracker::default();
            tracker.start(app.handle().clone())?;
            app.manage(tracker);
            app.manage(services::input::GameInput::default());
            let hotkeys = services::hotkeys::HotkeyHost::default();
            hotkeys.start(app.handle().clone())?;
            app.manage(hotkeys);
            let discord = services::discord_rpc::DiscordRpc::default();
            discord.start(app.handle().clone())?;
            app.manage(discord);
            services::tray::init(app.handle())?;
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
        .run(tauri::generate_context!())
        .expect("error while running UberExile");
}
