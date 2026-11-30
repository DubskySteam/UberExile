// Game-server latency monitor. Main window only. A run starts only from
// `startProbe` (a click), against the last server Client.txt named; nothing probes on its own.
import { create } from 'zustand';
import { commands, errorMessage, events } from '@/core/ipc';
import { onLogEvent } from '@/core/log';
import {
  connectTime,
  INITIAL_NET_MONITOR,
  isActive,
  type NetMonitorState,
  runDone,
  runFailed,
  runStarted,
  runStarting,
  sampleReceived,
  serverSeen,
} from './monitor-state';

export const useNetMonitor = create<NetMonitorState>(() => INITIAL_NET_MONITOR);

const apply = (f: (s: NetMonitorState) => NetMonitorState) => useNetMonitor.setState(f, true);

/** Starts one run of `seconds` (one click = one run). Ignored while a run is active. */
export async function startProbe(seconds: number): Promise<void> {
  const { server, run } = useNetMonitor.getState();
  if (!server || isActive(run)) return;
  apply((s) => runStarting(s, server.ip, seconds));
  try {
    const id = await commands.netProbeStart(server.ip, seconds);
    apply((s) => runStarted(s, id));
  } catch (e) {
    console.error('net probe start failed', e);
    apply((s) => runFailed(s, errorMessage(e)));
  }
}

export async function stopProbe(): Promise<void> {
  try {
    await commands.netProbeStop();
  } catch (e) {
    console.error('net probe stop failed', e);
  }
}

/** Bootstrap: follow the server lines and the probe events. Returns a disposer. */
export async function startNetMonitor(): Promise<() => void> {
  const offs = [
    onLogEvent('server.instance', ({ event, line }) =>
      apply((s) => serverSeen(s, event.ip, event.port, line.timestamp)),
    ),
    onLogEvent('server.connect-time', ({ event }) => apply((s) => connectTime(s, event.ms))),
    await events.netProbeSample.listen(({ payload }) => apply((s) => sampleReceived(s, payload))),
    await events.netProbeDone.listen(({ payload }) => apply((s) => runDone(s, payload))),
  ];
  return () => {
    for (const off of offs) off();
  };
}
