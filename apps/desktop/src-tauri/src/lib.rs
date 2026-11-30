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
        .plugin(tauri_plugin_clipboard_manager::init())
        .invoke_handler(specta.invoke_handler())
        .setup(move |app| {
            specta.mount_events(app);
            // Created hidden: size it for the cursor's monitor at 16:9, then show it.
            services::main_window::init(app.handle());
            app.manage(services::log_tail::LogTail::default());
            let tracker = services::game_window::GameWindowTracker::default();
            tracker.start(app.handle().clone())?;
            app.manage(tracker);
            app.manage(services::input::GameInput::default());
            services::tray::init(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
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
