// Settings → Network "Game server": the server Client.txt last named, and an
// optional ping run (one click = one bounded run, ≤ 1 probe/s) with a live chart and a summary.
import type { LatencyStats, LatencyVerdict } from '@uberexile/domain/net';
import { Play, Square } from 'lucide-react';
import { useState } from 'react';
import {
  isActive,
  monitorView,
  RUN_SECONDS,
  startProbe,
  stopProbe,
  useNetMonitor,
} from '@/core/net/main';
import { Badge, Button, Card, Segmented, Stat } from '@/shared/ui';
import { LatencyChart } from './LatencyChart';

type Seconds = (typeof RUN_SECONDS)[number];
const DURATIONS = RUN_SECONDS.map((s) => ({ value: s, label: `${s / 60} min` }));

const VERDICT: Record<
  LatencyVerdict,
  { tone: 'success' | 'accent' | 'danger' | 'neutral'; text: string }
> = {
  good: { tone: 'success', text: 'Good: low, steady ping, no loss' },
  ok: { tone: 'accent', text: 'OK: playable, some delay or jitter' },
  bad: { tone: 'danger', text: 'Bad: high ping, jitter or packet loss' },
  unknown: { tone: 'neutral', text: 'Too short to rate' },
};

const ms = (v: number | null) => (v === null ? '–' : `${Math.round(v)} ms`);

function Summary({ stats }: { stats: LatencyStats }) {
  return (
    <div className="grid grid-cols-3 gap-2 @3xl:grid-cols-6">
      <Stat label="Average" value={ms(stats.avg)} extra={`min ${ms(stats.min)}`} />
      <Stat label="95 %" value={ms(stats.p95)} extra={`max ${ms(stats.max)}`} />
      <Stat label="Jitter" value={ms(stats.jitter)} />
      <Stat
        label="Loss"
        value={`${stats.lossPct} %`}
        extra={`${stats.lost} of ${stats.sent}`}
        valueClassName={stats.lost > 0 ? 'text-danger' : undefined}
      />
      <Stat label="Spikes" value={stats.spikes} extra="> 2× median" />
      <Stat label="Probes" value={stats.sent} />
    </div>
  );
}

export function GameServerCard() {
  const state = useNetMonitor();
  const [seconds, setSeconds] = useState<Seconds>(60);
  const { server, run } = state;
  const view = monitorView(state);
  const active = isActive(run);
  return (
    <Card
      title="Game server"
      actions={
        server && (
          <div className="flex items-center gap-2">
            {!active && (
              <Segmented<Seconds>
                aria-label="Run length"
                value={seconds}
                onChange={setSeconds}
                options={DURATIONS}
              />
            )}
            {active ? (
              <Button
                // Until Start returns, Rust has no run to stop (a Stop then would be lost).
                disabled={run?.status === 'starting'}
                onClick={() => void stopProbe()}
              >
                <Square className="size-4" /> Stop
              </Button>
            ) : (
              // One click = one bounded run.
              <Button variant="primary" onClick={() => void startProbe(seconds)}>
                <Play className="size-4" /> Start
              </Button>
            )}
          </div>
        )
      }
    >
      {!server ? (
        <p className="text-sm text-muted">
          No game server seen yet. The address comes from Client.txt: with the game running, change
          zone once while UberExile is open.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            <span className="font-mono">
              {server.ip}:{server.port}
            </span>
            <span className="text-muted">
              {' '}
              · connected {server.seenAt.slice(11)}
              {server.connectMs !== null && ` · the client's connect time ${server.connectMs} ms`}
            </span>
          </p>
          {run && run.target !== server.ip && (
            <p className="text-xs text-muted">
              Results below are for {run.target}; you have moved to another server since.
            </p>
          )}
          {view.phase === 'error' && <p className="text-sm text-danger">{run?.error}</p>}
          {run && run.samples.length > 0 && <LatencyChart samples={run.samples} />}
          {view.phase === 'running' && (
            <p className="text-xs text-muted">
              {run?.samples.length ?? 0} / {run?.seconds} probes · avg {ms(view.stats?.avg ?? null)}{' '}
              · loss {view.stats?.lossPct ?? 0} %
            </p>
          )}
          {view.phase === 'finished' && view.stats && (
            <>
              {view.noAnswer ? (
                <p className="text-sm text-muted">
                  The server did not answer any ping. Some servers ignore ping, so this does not
                  mean the connection is broken.
                </p>
              ) : (
                view.verdict && (
                  <div className="flex items-center gap-2 text-sm">
                    <Badge tone={VERDICT[view.verdict].tone}>{view.verdict}</Badge>
                    <span>{VERDICT[view.verdict].text}</span>
                    {run?.status === 'stopped' && (
                      <span className="text-muted">(stopped early)</span>
                    )}
                  </div>
                )
              )}
              <Summary stats={view.stats} />
            </>
          )}
          <p className="text-[11px] text-muted">
            One ping per second from UberExile to this server, only while a run lasts. The game's
            own traffic is never read.
          </p>
        </div>
      )}
    </Card>
  );
}
