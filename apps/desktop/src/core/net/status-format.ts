// Text for the request indicator and waiting checks. Pure; overlay-safe.
import type { HttpLaneView, HttpLevel, HttpStatusState } from './status-state';

/** `10 s`, `5 min`, `6 h`. */
export function periodText(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} h`;
}

/** `1:05` from 65 s; plain seconds below a minute. */
export function countdownText(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  return `${m}:${String(seconds % 60).padStart(2, '0')}`;
}

export function indicatorText(s: HttpStatusState): string {
  switch (s.level) {
    case 'cooldown':
      return `Cooldown ${countdownText(s.waitS)}`;
    case 'near':
      return s.pending > 0 ? `Near limit · ${s.pending} running` : 'Near rate limit';
    case 'busy':
      return s.pending === 1 ? '1 request' : `${s.pending} requests`;
    default:
      return 'Requests idle';
  }
}

/** Short state word per lane for the detail list. */
export const LEVEL_TEXT: Record<HttpLevel, string> = {
  cooldown: 'cooldown',
  near: 'near limit',
  busy: 'running',
  idle: 'ok',
};

/** `3/5 per 10 s · 4/15 per 1 min`; only windows with hits, or the shortest one. */
export function windowsText(lane: HttpLaneView): string {
  const shown = lane.windows.filter((w) => w.used > 0);
  const list = shown.length > 0 ? shown : lane.windows.slice(0, 1);
  return list.map((w) => `${w.used}/${w.maxHits} per ${periodText(w.period)}`).join(' · ');
}

/**
 * Why a check is still loading: `Waiting for the Trade search limit: 8 s`. Null when no request
 * is held back. `labels` narrows it to the lanes the caller uses (e.g. trade only).
 */
export function waitingText(s: HttpStatusState, labels?: readonly string[]): string | null {
  const held = s.lanes
    .filter((l) => l.level === 'cooldown' && l.pending > 0 && l.waitS > 0)
    .filter((l) => !labels || labels.includes(l.label))
    .sort((a, b) => b.waitS - a.waitS)[0];
  if (!held) return null;
  const kind = held.penalty ? 'cooldown' : 'limit';
  return `Waiting for the ${held.label} ${kind}: ${countdownText(held.waitS)}`;
}

/** Lane labels a check waits on (labels come from domain `laneLabel`). */
export const TRADE_LANES: readonly string[] = ['Trade search', 'Trade listings', 'Trade data'];
export const NINJA_LANES: readonly string[] = ['poe.ninja'];

/** Right-hand text of one lane in the indicator list: `next in 8 s`, `cooldown 1:00`, `ok`. */
export function laneWaitText(lane: HttpLaneView): string {
  if (lane.waitS <= 0) return LEVEL_TEXT[lane.level];
  return `${lane.penalty ? 'cooldown' : 'next in'} ${countdownText(lane.waitS)}`;
}
