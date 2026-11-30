// Game-server latency monitor state. Pure reducers + view; the store wires the log bus
// (`server.instance`, `server.connect-time`) and the probe events into them.
import {
  type LatencySample,
  type LatencyStats,
  type LatencyVerdict,
  latencyStats,
  latencyVerdict,
} from '@uberexile/domain/net';

/** Run lengths offered in the UI (seconds); the probe allows up to 900. */
export const RUN_SECONDS = [60, 300, 900] as const;

export interface ServerInfo {
  ip: string;
  port: number;
  /** Log timestamp of the connect line. */
  seenAt: string;
  /** The client's own connect time, from the next log line. */
  connectMs: number | null;
}

export type RunStatus = 'starting' | 'running' | 'done' | 'stopped' | 'error';

export interface ProbeRun {
  /** Run id from the probe; null until `net_probe_start` returns. */
  id: number | null;
  /** Id of the run before this one: older samples are ignored. */
  prevId: number;
  target: string;
  seconds: number;
  samples: LatencySample[];
  status: RunStatus;
  error: string | null;
}

export interface NetMonitorState {
  server: ServerInfo | null;
  run: ProbeRun | null;
}

export const INITIAL_NET_MONITOR: NetMonitorState = { server: null, run: null };

export const isActive = (run: ProbeRun | null): boolean =>
  run?.status === 'starting' || run?.status === 'running';

export function serverSeen(
  s: NetMonitorState,
  ip: string,
  port: number,
  at: string,
): NetMonitorState {
  return { ...s, server: { ip, port, seenAt: at, connectMs: null } };
}

export function connectTime(s: NetMonitorState, ms: number): NetMonitorState {
  return s.server ? { ...s, server: { ...s.server, connectMs: ms } } : s;
}

export function runStarting(s: NetMonitorState, target: string, seconds: number): NetMonitorState {
  const prevId = s.run?.id ?? s.run?.prevId ?? 0;
  const run: ProbeRun = {
    id: null,
    prevId,
    target,
    seconds,
    samples: [],
    status: 'starting',
    error: null,
  };
  return { ...s, run };
}

export function runStarted(s: NetMonitorState, id: number): NetMonitorState {
  if (!s.run || s.run.status !== 'starting') return s;
  return { ...s, run: { ...s.run, id, status: 'running' } };
}

export function runFailed(s: NetMonitorState, error: string): NetMonitorState {
  return s.run ? { ...s, run: { ...s.run, status: 'error', error } } : s;
}

/** Samples can arrive before the start command returns: a newer run id adopts the run. */
function owns(run: ProbeRun, id: number): boolean {
  return run.id === null ? id > run.prevId : run.id === id;
}

export function sampleReceived(
  s: NetMonitorState,
  e: { run: number; seq: number; rttMs: number | null },
): NetMonitorState {
  const run = s.run;
  if (!run || !isActive(run) || !owns(run, e.run)) return s;
  if (run.samples.some((x) => x.seq === e.seq)) return s;
  const samples = [...run.samples, { seq: e.seq, rttMs: e.rttMs }];
  return { ...s, run: { ...run, id: e.run, status: 'running', samples } };
}

export function runDone(
  s: NetMonitorState,
  e: { run: number; completed: boolean },
): NetMonitorState {
  const run = s.run;
  if (!run || !owns(run, e.run) || !isActive(run)) return s;
  return { ...s, run: { ...run, id: e.run, status: e.completed ? 'done' : 'stopped' } };
}

export type MonitorPhase = 'no-server' | 'idle' | 'running' | 'finished' | 'error';

export interface MonitorView {
  phase: MonitorPhase;
  stats: LatencyStats | null;
  verdict: LatencyVerdict | null;
  /** 0..1 while running. */
  progress: number;
  /** Every probe lost after a few tries: the server does not answer ping. */
  noAnswer: boolean;
}

const NO_ANSWER_AFTER = 5;

export function monitorView(s: NetMonitorState): MonitorView {
  const run = s.run;
  if (!run)
    return {
      phase: s.server ? 'idle' : 'no-server',
      stats: null,
      verdict: null,
      progress: 0,
      noAnswer: false,
    };
  const stats = latencyStats(run.samples);
  const noAnswer = stats.sent >= NO_ANSWER_AFTER && stats.lost === stats.sent;
  const phase: MonitorPhase =
    run.status === 'error' ? 'error' : isActive(run) ? 'running' : 'finished';
  return {
    phase,
    stats,
    verdict: phase === 'finished' && !noAnswer ? latencyVerdict(stats) : null,
    progress: Math.min(1, run.samples.length / run.seconds),
    noAnswer,
  };
}
