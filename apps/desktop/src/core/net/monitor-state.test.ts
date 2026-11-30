import { describe, expect, it } from 'vitest';
import {
  connectTime,
  INITIAL_NET_MONITOR,
  monitorView,
  type NetMonitorState,
  runDone,
  runFailed,
  runStarted,
  runStarting,
  sampleReceived,
  serverSeen,
} from './monitor-state';

const withServer = (): NetMonitorState =>
  connectTime(serverSeen(INITIAL_NET_MONITOR, '109.200.198.75', 6112, '2026/11/27 19:13:06'), 31);

const samples = (s: NetMonitorState, run: number, rtts: (number | null)[]) =>
  rtts.reduce((acc, rttMs, seq) => sampleReceived(acc, { run, seq, rttMs }), s);

describe('net monitor state', () => {
  it('has no server until the log names one; the connect time follows', () => {
    expect(monitorView(INITIAL_NET_MONITOR).phase).toBe('no-server');
    expect(connectTime(INITIAL_NET_MONITOR, 10)).toBe(INITIAL_NET_MONITOR);
    const s = withServer();
    expect(s.server).toEqual({
      ip: '109.200.198.75',
      port: 6112,
      seenAt: '2026/11/27 19:13:06',
      connectMs: 31,
    });
    expect(monitorView(s).phase).toBe('idle');
    // A new server line resets the connect time until its own line arrives.
    expect(serverSeen(s, '1.2.3.4', 6112, 'x').server?.connectMs).toBeNull();
  });

  it('runs: starting → running → finished with stats and a verdict', () => {
    let s = runStarting(withServer(), '109.200.198.75', 60);
    expect(monitorView(s).phase).toBe('running');
    s = runStarted(s, 1);
    s = samples(s, 1, [19, 20, 19, 21, 20, 19]);
    expect(monitorView(s)).toMatchObject({ phase: 'running', progress: 0.1, verdict: null });
    s = runDone(s, { run: 1, completed: true });
    const v = monitorView(s);
    expect(v).toMatchObject({ phase: 'finished', verdict: 'good', noAnswer: false });
    expect(v.stats?.avg).toBe(19.7);
    expect(s.run?.status).toBe('done');
  });

  it('adopts samples that arrive before the start command returns', () => {
    let s = runStarting(withServer(), 'ip', 60);
    s = sampleReceived(s, { run: 1, seq: 0, rttMs: 20 });
    expect(s.run).toMatchObject({ id: 1, status: 'running' });
    expect(runStarted(s, 1)).toBe(s);
  });

  it('ignores samples of an older run, duplicates and samples after the end', () => {
    let s = runDone(samples(runStarted(runStarting(withServer(), 'ip', 60), 1), 1, [20]), {
      run: 1,
      completed: false,
    });
    expect(s.run?.status).toBe('stopped');
    s = runStarting(s, 'ip', 60);
    s = sampleReceived(s, { run: 1, seq: 1, rttMs: 99 }); // late sample of run 1
    expect(s.run?.samples).toEqual([]);
    s = samples(s, 2, [20]);
    s = sampleReceived(s, { run: 2, seq: 0, rttMs: 50 }); // duplicate seq
    expect(s.run?.samples).toEqual([{ seq: 0, rttMs: 20 }]);
    s = runDone(s, { run: 2, completed: true });
    expect(sampleReceived(s, { run: 2, seq: 1, rttMs: 20 })).toBe(s);
  });

  it('says the server does not answer ping instead of rating it', () => {
    let s = runStarted(runStarting(withServer(), 'ip', 60), 1);
    s = runDone(samples(s, 1, [null, null, null, null, null]), { run: 1, completed: false });
    expect(monitorView(s)).toMatchObject({ phase: 'finished', noAnswer: true, verdict: null });
  });

  it('a failed start is an error phase with the message', () => {
    const s = runFailed(runStarting(withServer(), 'ip', 60), 'ICMP unavailable');
    expect(monitorView(s).phase).toBe('error');
    expect(s.run?.error).toBe('ICMP unavailable');
  });
});
