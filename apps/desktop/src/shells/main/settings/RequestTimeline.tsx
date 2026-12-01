// Settings → Network request timeline: every httpFetch attempt this session, one row per
// limiter lane, and the latest requests as a list. Reads the session log only; sends nothing.
import {
  type RequestKind,
  type RequestRecord,
  requestKind,
  timelineRows,
} from '@uberexile/domain/net';
import { useEffect, useState } from 'react';
import { useRequestLog } from '@/core/net/main';
import { Card, cn, EmptyState, Segmented } from '@/shared/ui';

const SPANS = [
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
] as const;
type SpanMin = (typeof SPANS)[number]['value'];

/** Slide the time axis while something is visible; no timer once the span is empty. */
const TICK_MS = 5000;
const LIST_MAX = 15;

const SENT_CLASS: Record<RequestKind, string> = {
  ok: 'bg-accent',
  error: 'bg-danger',
  limited: 'bg-chaos',
};
const KIND_TEXT: Record<RequestKind, string> = {
  ok: 'text-text',
  error: 'text-danger',
  limited: 'text-chaos',
};

const ms = (n: number) => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} s`);
const clockTime = (t: number) => new Date(t).toLocaleTimeString([], { hour12: false });
const statusText = (r: RequestRecord) =>
  r.status !== null ? String(r.status) : r.error === 'rate-limited' ? 'not sent' : 'no answer';

function describe(r: RequestRecord): string {
  const queued = (r.sentAt ?? r.endedAt) - r.queuedAt;
  const took = r.sentAt === null ? 0 : r.endedAt - r.sentAt;
  return `${clockTime(r.queuedAt)} ${r.method} ${r.target}: ${statusText(r)}, queued ${ms(queued)}, took ${ms(took)}${r.retry ? ' (retry)' : ''}`;
}

function useNow(log: readonly RequestRecord[], spanMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  const newest = log.at(-1)?.endedAt ?? 0;
  useEffect(() => {
    setNow(Date.now());
    if (newest < Date.now() - spanMs) return;
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [newest, spanMs]);
  return now;
}

function Timeline({
  log,
  spanMs,
  now,
}: {
  log: readonly RequestRecord[];
  spanMs: number;
  now: number;
}) {
  const rows = timelineRows(log, now, spanMs);
  if (rows.length === 0) return <p className="text-xs text-muted">No requests in this span.</p>;
  return (
    <div className="flex flex-col gap-1">
      {rows.map((row) => (
        <div key={row.lane} className="flex items-center gap-2 text-xs">
          <span className="w-28 shrink-0 truncate text-muted" title={row.lane}>
            {row.lane}
          </span>
          <div className="relative h-4 min-w-0 flex-1 rounded bg-panel-2">
            {row.bars.map((b) => (
              <div
                key={b.id}
                title={describe(b.record)}
                className="absolute inset-y-0.5 flex min-w-[3px]"
                style={{ left: `${b.left}%`, width: `${b.queued + b.sent}%` }}
              >
                {b.queued > 0 && (
                  <span className="h-full bg-muted/40" style={{ flexGrow: b.queued }} />
                )}
                <span
                  className={cn('h-full min-w-[3px]', SENT_CLASS[b.kind])}
                  style={{ flexGrow: Math.max(b.sent, 0.001) }}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-between pl-30 text-[10px] text-muted">
        <span>−{spanMs / 60_000} min</span>
        <span>now</span>
      </div>
    </div>
  );
}

function Latest({ log }: { log: readonly RequestRecord[] }) {
  const latest = log.slice(-LIST_MAX).reverse();
  return (
    <table className="mt-3 w-full table-fixed text-xs">
      <thead className="text-left text-muted">
        <tr>
          <th className="w-16 font-normal">Time</th>
          <th className="w-28 font-normal">Lane</th>
          <th className="font-normal">Request</th>
          <th className="w-16 text-right font-normal">Queued</th>
          <th className="w-16 text-right font-normal">Took</th>
          <th className="w-18 text-right font-normal">Status</th>
        </tr>
      </thead>
      <tbody className="font-mono">
        {latest.map((r) => {
          const sentAt = r.sentAt ?? r.endedAt;
          return (
            <tr key={r.id} className="border-t border-border">
              <td className="py-0.5">{clockTime(r.queuedAt)}</td>
              <td className="truncate font-sans" title={r.lane}>
                {r.lane}
              </td>
              <td className="truncate" title={`${r.method} ${r.target}`}>
                {r.method} {r.target}
                {r.retry && <span className="font-sans text-muted"> (retry)</span>}
              </td>
              <td className="text-right text-muted">{ms(sentAt - r.queuedAt)}</td>
              <td className="text-right">{r.sentAt === null ? '–' : ms(r.endedAt - r.sentAt)}</td>
              <td className={cn('text-right', KIND_TEXT[requestKind(r)])}>{statusText(r)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function RequestTimeline() {
  const log = useRequestLog();
  const [span, setSpan] = useState<SpanMin>(5);
  const spanMs = span * 60_000;
  const now = useNow(log, spanMs);
  return (
    <Card
      title="Request timeline"
      actions={
        <Segmented<SpanMin>
          aria-label="Time span"
          value={span}
          onChange={setSpan}
          options={SPANS}
        />
      }
    >
      {log.length === 0 ? (
        <EmptyState title="No requests yet">
          Price checks, league lists and trade searches show up here (this session only).
        </EmptyState>
      ) : (
        <>
          <Timeline log={log} spanMs={spanMs} now={now} />
          <p className="mt-2 flex gap-3 text-[10px] text-muted">
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-muted/40" />
              queued by the rate limiter
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-accent" />
              ok
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-danger" />
              error
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-sm bg-chaos" />
              rate limited (429)
            </span>
          </p>
          <Latest log={log} />
        </>
      )}
    </Card>
  );
}
