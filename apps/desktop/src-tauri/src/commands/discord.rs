use tauri::State;

use crate::error::{AppError, AppResult};
use crate::services::discord_rpc::{
    DiscordActivity, DiscordRpc, is_valid_client_id, validate_activity,
};

/// Shows `activity` as the Discord Rich Presence of application `client_id`.
/// Only queues it: the worker connects, keeps the latest request and rate-limits.
/// Progress arrives as `DiscordRpcStatus` events.
#[tauri::command]
#[specta::specta]
pub fn discord_set_activity(
    rpc: State<'_, DiscordRpc>,
    client_id: String,
    activity: DiscordActivity,
) -> AppResult<()> {
    if !is_valid_client_id(&client_id) {
        return Err(AppError::InvalidInput(format!(
            "not a Discord application id: {client_id}"
        )));
    }
    validate_activity(&activity).map_err(AppError::InvalidInput)?;
    rpc.set(client_id, activity);
    Ok(())
}

/// Removes the presence and closes the connection to Discord.
#[tauri::command]
#[specta::specta]
pub fn discord_clear(rpc: State<'_, DiscordRpc>) {
    rpc.clear();
}
