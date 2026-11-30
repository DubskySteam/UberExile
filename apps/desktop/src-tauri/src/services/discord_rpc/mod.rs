//! Discord Rich Presence over Discord's local IPC pipe. TS builds the activity
//! (`@uberexile/domain/presence`); this only connects, frames and sends it. No game access, no HTTP.
//! One worker thread owns the connection. Requests only replace the "desired" activity (latest
//! wins), so commands never block. The thread lives as long as the app: when the process exits
//! the pipe closes and Discord drops the presence by itself. Known limit: pipe reads have no
//! timeout, so a Discord that accepts but never replies stalls the worker until it closes the pipe.

mod connection;
mod pipe;
mod protocol;

pub use protocol::{DiscordActivity, is_valid_client_id, validate_activity};

use std::io;
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};

use tauri::AppHandle;
use tauri_specta::Event;

use crate::error::AppResult;
use crate::events::{DiscordRpcState, DiscordRpcStatus};
use connection::{Connection, RpcError};

/// Discord allows 5 SET_ACTIVITY per 20 s (an unofficial figure); stay well below.
const MIN_SEND_INTERVAL: Duration = Duration::from_secs(4);
/// Reconnect delay while Discord is closed or the connection broke.
const RETRY_INTERVAL: Duration = Duration::from_secs(15);
const IDLE_WAIT: Duration = Duration::from_secs(60);

#[derive(Default)]
struct Desired {
    client_id: String,
    activity: Option<DiscordActivity>,
    /// Set by requests and failed sends; cleared when the worker picks the job up.
    dirty: bool,
}

#[derive(Default)]
struct Shared {
    desired: Mutex<Desired>,
    wake: Condvar,
}

impl Shared {
    fn request(&self, client_id: Option<String>, activity: Option<DiscordActivity>) {
        let mut d = self.desired.lock().expect("discord rpc lock poisoned");
        if let Some(id) = client_id {
            d.client_id = id;
        }
        d.activity = activity;
        d.dirty = true;
        drop(d);
        self.wake.notify_one();
    }
}

/// Managed state (`app.manage`); `start` spawns the worker once in `setup`.
#[derive(Default)]
pub struct DiscordRpc {
    shared: Arc<Shared>,
}

impl DiscordRpc {
    pub fn start(&self, app: AppHandle) -> AppResult<()> {
        let shared = Arc::clone(&self.shared);
        std::thread::Builder::new()
            .name("discord-rpc".into())
            .spawn(move || Worker::new(app).run(&shared))?;
        Ok(())
    }

    pub fn set(&self, client_id: String, activity: DiscordActivity) {
        self.shared.request(Some(client_id), Some(activity));
    }

    pub fn clear(&self) {
        self.shared.request(None, None);
    }
}

/// Earliest time the next job may run. Clearing never waits; sending respects the rate limit
/// and the reconnect delay.
fn ready_at(
    now: Instant,
    sending: bool,
    last_send: Option<Instant>,
    retry_at: Option<Instant>,
) -> Instant {
    if !sending {
        return now;
    }
    let after_send = last_send.map_or(now, |t| t + MIN_SEND_INTERVAL);
    now.max(after_send).max(retry_at.unwrap_or(now))
}

struct Worker {
    app: AppHandle,
    conn: Option<(String, Connection<pipe::Pipe>)>,
    status: DiscordRpcStatus,
    last_send: Option<Instant>,
    retry_at: Option<Instant>,
}

impl Worker {
    fn new(app: AppHandle) -> Self {
        Self {
            app,
            conn: None,
            status: DiscordRpcStatus::OFF,
            last_send: None,
            retry_at: None,
        }
    }

    fn run(mut self, shared: &Shared) {
        loop {
            let (client_id, activity) = self.next_job(shared);
            let done = match activity {
                Some(a) => self.send(&client_id, &a),
                None => {
                    self.clear();
                    true
                }
            };
            if !done {
                self.retry_at = Some(Instant::now() + RETRY_INTERVAL);
                shared
                    .desired
                    .lock()
                    .expect("discord rpc lock poisoned")
                    .dirty = true;
            }
        }
    }

    /// Blocks until there is a job and the rate limit allows it; returns the latest request.
    fn next_job(&self, shared: &Shared) -> (String, Option<DiscordActivity>) {
        let mut d = shared.desired.lock().expect("discord rpc lock poisoned");
        loop {
            let now = Instant::now();
            let at = ready_at(now, d.activity.is_some(), self.last_send, self.retry_at);
            if d.dirty && at <= now {
                d.dirty = false;
                return (d.client_id.clone(), d.activity.clone());
            }
            let wait = if d.dirty { at - now } else { IDLE_WAIT };
            d = shared
                .wake
                .wait_timeout(d, wait)
                .expect("discord rpc lock poisoned")
                .0;
        }
    }

    /// False if it should be retried later (Discord closed or the connection broke).
    fn send(&mut self, client_id: &str, activity: &DiscordActivity) -> bool {
        if self.conn.as_ref().is_some_and(|(id, _)| id != client_id) {
            self.conn = None;
        }
        // A connection from before a Discord restart fails on first use: reconnect once at once.
        let reused = self.conn.is_some();
        let result = match self.try_send(client_id, activity) {
            Err(RpcError::Io(_)) if reused => {
                self.conn = None;
                self.try_send(client_id, activity)
            }
            other => other,
        };
        match result {
            Ok(()) => {
                self.last_send = Some(Instant::now());
                self.retry_at = None;
                self.publish(DiscordRpcState::Connected, None);
                true
            }
            Err(e) => self.failed(e),
        }
    }

    fn try_send(&mut self, client_id: &str, activity: &DiscordActivity) -> Result<(), RpcError> {
        let conn = match &mut self.conn {
            Some((_, conn)) => conn,
            None => {
                self.publish(DiscordRpcState::Connecting, None);
                let conn = Connection::handshake(pipe::open()?, client_id)?;
                &mut self.conn.insert((client_id.to_owned(), conn)).1
            }
        };
        conn.set_activity(std::process::id(), Some(activity))
    }

    /// Maps a failure to a status; true = don't retry (it would fail the same way until the
    /// next request, e.g. an invalid application id or a rejected activity).
    fn failed(&mut self, e: RpcError) -> bool {
        let message = Some(e.to_string());
        let (state, done) = match &e {
            RpcError::Rejected(_) => {
                self.last_send = Some(Instant::now());
                (DiscordRpcState::Error, true)
            }
            RpcError::Closed(_) => (DiscordRpcState::Error, true),
            RpcError::Io(io) => match io.kind() {
                io::ErrorKind::Unsupported => (DiscordRpcState::Error, true),
                io::ErrorKind::NotFound
                | io::ErrorKind::BrokenPipe
                | io::ErrorKind::UnexpectedEof
                | io::ErrorKind::ConnectionReset => (DiscordRpcState::DiscordNotRunning, false),
                _ => (DiscordRpcState::Error, false),
            },
        };
        if !matches!(e, RpcError::Rejected(_)) {
            self.conn = None;
        }
        self.publish(state, message);
        done
    }

    fn clear(&mut self) {
        if let Some((_, mut conn)) = self.conn.take()
            && let Err(e) = conn.set_activity(std::process::id(), None)
        {
            log::warn!("discord rpc: clear failed: {e}");
        }
        self.retry_at = None;
        self.publish(DiscordRpcState::Off, None);
    }

    /// Emits `DiscordRpcStatus` only on change.
    fn publish(&mut self, state: DiscordRpcState, message: Option<String>) {
        let next = DiscordRpcStatus { state, message };
        if next == self.status {
            return;
        }
        if state == DiscordRpcState::Error
            && let Some(m) = &next.message
        {
            log::warn!("discord rpc: {m}");
        }
        self.status = next.clone();
        if let Err(e) = next.emit(&self.app) {
            log::warn!("discord rpc: status emit failed: {e}");
        }
    }
}

#[cfg(test)]
mod tests;
