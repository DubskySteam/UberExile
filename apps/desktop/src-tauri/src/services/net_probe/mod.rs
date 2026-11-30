//! Game-server latency probe: ICMP echo from our own process to an IPv4
//! address the user picked (TS takes it from Client.txt). Started by a click, at most 1 probe/s,
//! bounded to `MAX_SECONDS`, stops at the end, on `stop`, and ends with the process. Raw samples only;
//! statistics live in `domain/net`, not here. Never touches the game's sockets or traffic.

use std::net::Ipv4Addr;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use tauri::AppHandle;
use tauri_specta::Event;

use crate::error::{AppError, AppResult};
use crate::events::{NetProbeDone, NetProbeSample};

mod icmp;

/// Longest run (15 min).
pub const MAX_SECONDS: u32 = 900;
/// One probe per interval, never faster.
pub const INTERVAL: Duration = Duration::from_secs(1);
/// Reply timeout per probe; later replies count as lost.
pub const TIMEOUT_MS: u32 = 1000;
/// How often a sleeping run checks its stop flag.
const STOP_POLL: Duration = Duration::from_millis(50);

/// A unicast IPv4 literal; hostnames, IPv6, broadcast/multicast/unspecified and link-local are
/// rejected. TS owns the "from Client.txt" rule; loopback stays allowed for tests.
pub fn parse_target(target: &str) -> AppResult<Ipv4Addr> {
    let ip: Ipv4Addr = target
        .trim()
        .parse()
        .map_err(|_| AppError::InvalidInput(format!("not an IPv4 address: {target}")))?;
    if ip.is_unspecified() || ip.is_broadcast() || ip.is_multicast() || ip.is_link_local() {
        return Err(AppError::InvalidInput(format!(
            "not a unicast address: {ip}"
        )));
    }
    Ok(ip)
}

pub fn validate_seconds(seconds: u32) -> AppResult<u32> {
    if seconds == 0 || seconds > MAX_SECONDS {
        return Err(AppError::InvalidInput(format!(
            "duration must be 1..={MAX_SECONDS} s, got {seconds}"
        )));
    }
    Ok(seconds)
}

/// Runs `count` probes, one per `interval`, unless `stop` is set. `echo` sends one probe and
/// returns the round trip in ms (None = lost); `sample(seq, rtt)` reports it.
/// Returns true when all probes ran (not stopped).
pub fn run_probes(
    count: u32,
    interval: Duration,
    stop: &AtomicBool,
    mut echo: impl FnMut() -> Option<u32>,
    mut sample: impl FnMut(u32, Option<u32>),
) -> bool {
    for seq in 0..count {
        if stop.load(Ordering::Relaxed) {
            return false;
        }
        let started = Instant::now();
        sample(seq, echo());
        if seq + 1 == count {
            break;
        }
        while started.elapsed() < interval {
            if stop.load(Ordering::Relaxed) {
                return false;
            }
            std::thread::sleep(STOP_POLL.min(interval.saturating_sub(started.elapsed())));
        }
    }
    true
}

struct Running {
    stop: Arc<AtomicBool>,
    handle: JoinHandle<()>,
}

/// Managed state: at most one run at a time; a new start replaces the running one.
#[derive(Default)]
pub struct NetProbe {
    running: Mutex<Option<Running>>,
    next_run: AtomicU32,
}

fn halt(r: Running) {
    r.stop.store(true, Ordering::Relaxed);
    let _ = r.handle.join();
}

impl NetProbe {
    /// Starts a run and returns its id (samples and the done event carry it).
    pub fn start(&self, app: AppHandle, target: &str, seconds: u32) -> AppResult<u32> {
        let ip = parse_target(target)?;
        let seconds = validate_seconds(seconds)?;
        let icmp = icmp::Icmp::open()?;
        let run = self.next_run.fetch_add(1, Ordering::Relaxed) + 1;
        self.replace(move |stop| {
            std::thread::Builder::new()
                .name("net-probe".into())
                .spawn(move || {
                    let completed = run_probes(
                        seconds,
                        INTERVAL,
                        &stop,
                        || icmp.echo(ip, TIMEOUT_MS),
                        |seq, rtt_ms| {
                            if let Err(e) = (NetProbeSample { run, seq, rtt_ms }).emit(&app) {
                                log::warn!("net probe: sample emit failed: {e}");
                            }
                        },
                    );
                    if let Err(e) = (NetProbeDone { run, completed }).emit(&app) {
                        log::warn!("net probe: done emit failed: {e}");
                    }
                })
        })?;
        Ok(run)
    }

    /// Stops the old run and stores the new one under ONE lock, so concurrent starts (the
    /// commands are async) can never leave a second probe thread running (at most 1 probe per second).
    fn replace(
        &self,
        spawn: impl FnOnce(Arc<AtomicBool>) -> std::io::Result<JoinHandle<()>>,
    ) -> AppResult<()> {
        let mut guard = self.running.lock().expect("net probe lock poisoned");
        if let Some(old) = guard.take() {
            halt(old);
        }
        let stop = Arc::new(AtomicBool::new(false));
        let handle = spawn(Arc::clone(&stop))?;
        *guard = Some(Running { stop, handle });
        Ok(())
    }

    /// Stops the running probe (if any) and waits for its thread (≤ one probe timeout). On app
    /// exit the thread simply ends with the process.
    pub fn stop(&self) {
        let taken = self.running.lock().expect("net probe lock poisoned").take();
        if let Some(r) = taken {
            halt(r);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_unicast_ipv4_literals_only() {
        assert_eq!(
            parse_target(" 109.200.198.75 ").unwrap(),
            Ipv4Addr::new(109, 200, 198, 75)
        );
        assert!(parse_target("127.0.0.1").is_ok());
        for bad in [
            "",
            "lon.login.pathofexile.com",
            "::1",
            "0.0.0.0",
            "255.255.255.255",
            "224.0.0.1",
            "169.254.1.1",
            "1.2.3.4:6112",
        ] {
            assert!(parse_target(bad).is_err(), "{bad} should be rejected");
        }
    }

    #[test]
    fn duration_is_bounded() {
        assert!(validate_seconds(0).is_err());
        assert!(validate_seconds(MAX_SECONDS + 1).is_err());
        assert_eq!(validate_seconds(60).unwrap(), 60);
    }

    #[test]
    fn runs_count_probes_and_reports_each() {
        let stop = AtomicBool::new(false);
        let mut rtts = [Some(20), None, Some(22)].into_iter();
        let mut seen = Vec::new();
        let done = run_probes(
            3,
            Duration::from_millis(1),
            &stop,
            || rtts.next().flatten(),
            |seq, rtt| seen.push((seq, rtt)),
        );
        assert!(done);
        assert_eq!(seen, vec![(0, Some(20)), (1, None), (2, Some(22))]);
    }

    #[test]
    fn stops_when_the_flag_is_set() {
        let stop = AtomicBool::new(false);
        let mut sent = 0;
        let done = run_probes(
            10,
            Duration::from_millis(1),
            &stop,
            || {
                sent += 1;
                if sent == 2 {
                    stop.store(true, Ordering::Relaxed);
                }
                Some(1)
            },
            |_, _| {},
        );
        assert!(!done);
        assert_eq!(sent, 2);
    }

    #[test]
    fn keeps_the_interval_between_probes() {
        let stop = AtomicBool::new(false);
        let started = Instant::now();
        run_probes(3, Duration::from_millis(60), &stop, || Some(1), |_, _| {});
        // 3 probes = 2 gaps; no wait after the last one.
        let took = started.elapsed();
        assert!(took >= Duration::from_millis(120), "{took:?}");
        assert!(took < Duration::from_secs(2), "{took:?}");
    }

    #[test]
    fn concurrent_starts_leave_one_run_alive() {
        let probe = Arc::new(NetProbe::default());
        let alive = Arc::new(AtomicU32::new(0));
        let starts: Vec<_> = (0..8)
            .map(|_| {
                let (probe, alive) = (Arc::clone(&probe), Arc::clone(&alive));
                std::thread::spawn(move || {
                    probe
                        .replace(|stop| {
                            std::thread::Builder::new().spawn(move || {
                                alive.fetch_add(1, Ordering::SeqCst);
                                while !stop.load(Ordering::Relaxed) {
                                    std::thread::sleep(Duration::from_millis(2));
                                }
                                alive.fetch_sub(1, Ordering::SeqCst);
                            })
                        })
                        .unwrap();
                })
            })
            .collect();
        for s in starts {
            s.join().unwrap();
        }
        std::thread::sleep(Duration::from_millis(50));
        assert_eq!(alive.load(Ordering::SeqCst), 1);
        probe.stop();
        assert_eq!(alive.load(Ordering::SeqCst), 0);
    }

    #[cfg(windows)]
    #[test]
    fn localhost_answers_an_echo() {
        let icmp = icmp::Icmp::open().expect("ICMP handle");
        let rtt = icmp.echo(Ipv4Addr::LOCALHOST, TIMEOUT_MS);
        assert!(rtt.is_some(), "127.0.0.1 did not answer");
    }
}
