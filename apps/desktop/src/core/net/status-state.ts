// Rate-limit status view. Pure, no store registration: the overlay may import it.
import type { LaneStatus } from '@uberexile/domain/net';

export const HTTP_STATUS_STORE = 'core.http-status';

/** A window this full counts as "near the limit". */
export const NEAR_LIMIT = 0.8;
/** A 429 this recent is still shown. */
export const RECENT_429_MS = 5 * 60_000;

/** Worst first: what the indicator shows when lanes differ. */
export type HttpLevel = 'cooldown' | 'near' | 'busy' | 'idle';
const RANK: Record<HttpLevel, number> = { cooldown: 3, near: 2, busy: 1, idle: 0 };

export interface HttpLaneView {
  key: string;
  label: string;
  level: HttpLevel;
  pending: number;
  /** Whole seconds until the next request may go out (0 = now). */
  waitS: number;
  /** The wait is a server penalty / 429 lockout, not just a full window. */
  penalty: boolean;
  windows: { used: number; maxHits: number; period: number }[];
  recent429: boolean;
}

export interface HttpStatusState {
  level: HttpLevel;
  /** Longest wait over all lanes, in seconds. */
  waitS: number;
  pending: number;
  lanes: HttpLaneView[];
}

export const INITIAL_HTTP_STATUS: HttpStatusState = {
  level: 'idle',
  waitS: 0,
  pending: 0,
  lanes: [],
};

function laneLevel(l: LaneStatus, waitS: number): HttpLevel {
  if (waitS > 0 && (l.pending > 0 || l.penaltyMs > 0)) return 'cooldown';
  if (l.windows.some((w) => w.used >= w.maxHits * NEAR_LIMIT)) return 'near';
  return l.pending > 0 ? 'busy' : 'idle';
}

/** Limiter lanes → display state. A full window without queued requests is "near", not "cooldown". */
export function toHttpStatus(lanes: readonly LaneStatus[], now: number): HttpStatusState {
  const views = lanes
    .map((l): HttpLaneView => {
      const waitS = Math.ceil(l.waitMs / 1000);
      return {
        key: l.key,
        label: l.label,
        level: laneLevel(l, waitS),
        pending: l.pending,
        waitS,
        penalty: l.penaltyMs > 0,
        windows: l.windows.map(({ used, maxHits, period }) => ({ used, maxHits, period })),
        recent429: l.last429At !== null && now - l.last429At < RECENT_429_MS,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  const level = views.reduce<HttpLevel>(
    (worst, v) => (RANK[v.level] > RANK[worst] ? v.level : worst),
    'idle',
  );
  const busy = views.filter((v) => v.level === 'cooldown');
  return {
    level,
    waitS: Math.max(0, ...busy.map((v) => v.waitS)),
    pending: views.reduce((n, v) => n + v.pending, 0),
    lanes: views,
  };
}

/** Refresh delay while something can change on its own (countdown, windows emptying); null = idle. */
export function refreshDelayMs(s: HttpStatusState): number | null {
  if (s.pending > 0 || s.waitS > 0 || s.lanes.some((l) => l.penalty)) return 1000;
  if (s.lanes.some((l) => l.level === 'near' || l.recent429)) return 5000;
  return null;
}
