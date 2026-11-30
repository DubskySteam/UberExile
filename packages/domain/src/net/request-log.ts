// Request timeline: one record per attempt of the limited fetch, plus pure helpers for a
// session-only ring buffer and the timeline view. Nothing here is persisted or sent anywhere.

/** Records kept per session. */
export const REQUEST_LOG_MAX = 200;

export interface RequestRecord {
  /** Increasing per fetch instance. */
  id: number;
  method: string;
  /** Host + path, never the query string. */
  target: string;
  /** Limiter lane label (`laneLabel`). */
  lane: string;
  /** When this attempt started waiting for its lane (ms epoch). */
  queuedAt: number;
  /** When it was sent; null when it never was (the limiter gave up waiting). */
  sentAt: number | null;
  endedAt: number;
  /** HTTP status; null when there was no response. */
  status: number | null;
  /** `network` = no response; `rate-limited` = the limiter refused to wait this long. */
  error: 'network' | 'rate-limited' | null;
  /** An automatic retry after a 429. */
  retry: boolean;
}

export type RequestKind = 'ok' | 'error' | 'limited';

/** Host + path of a URL without query or fragment (search ids stay out of the log). */
export function requestTarget(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`;
  } catch {
    return url.split(/[?#]/)[0] ?? url;
  }
}

export function requestKind(r: Pick<RequestRecord, 'status' | 'error'>): RequestKind {
  if (r.status === 429 || r.error === 'rate-limited') return 'limited';
  if (r.error || r.status === null || r.status >= 400) return 'error';
  return 'ok';
}

/** Appends `rec`, keeping the newest `max` records (newest last). */
export function pushRequest(
  log: readonly RequestRecord[],
  rec: RequestRecord,
  max = REQUEST_LOG_MAX,
): RequestRecord[] {
  const out = [...log, rec];
  return out.length > max ? out.slice(out.length - max) : out;
}

export interface TimelineBar {
  id: number;
  /** Start of the bar, % of the span from the left. */
  left: number;
  /** Queued part (waiting for the limiter), % of the span. */
  queued: number;
  /** Sent part (request in flight), % of the span. */
  sent: number;
  kind: RequestKind;
  record: RequestRecord;
}

export interface TimelineRow {
  lane: string;
  bars: TimelineBar[];
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * One row per lane (sorted by label) with the records that overlap `[now - spanMs, now]`.
 * Parts before the span are cut off; a bar is at least visible as a thin mark (CSS min-width).
 */
export function timelineRows(
  log: readonly RequestRecord[],
  now: number,
  spanMs: number,
): TimelineRow[] {
  const start = now - spanMs;
  const pct = (t: number) => clamp(((t - start) / spanMs) * 100);
  const rows = new Map<string, TimelineBar[]>();
  for (const r of log) {
    if (r.endedAt < start || r.queuedAt > now) continue;
    const sentAt = r.sentAt ?? r.endedAt;
    const left = pct(r.queuedAt);
    const bar: TimelineBar = {
      id: r.id,
      left,
      queued: pct(sentAt) - left,
      sent: pct(r.endedAt) - pct(sentAt),
      kind: requestKind(r),
      record: r,
    };
    rows.set(r.lane, [...(rows.get(r.lane) ?? []), bar]);
  }
  return [...rows.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([lane, bars]) => ({ lane, bars }));
}
