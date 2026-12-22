// Times as the Campaign Splits page writes them.
import type { RunCategory } from '@uberexile/domain/splits';
import { formatClock } from '@/shared/lib/time';

/** A split or the run clock, always with hours: `0:20:31`, `12:31:56`. */
export function formatSplit(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60) % 60).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${Math.floor(total / 3600)}:${m}:${s}`;
}

/** Against the best run, with a real minus sign: `−1:39`, `+1:06`, `0:00`. */
export function formatDelta(ms: number): string {
  const sign = ms <= -1000 ? '−' : ms >= 1000 ? '+' : '';
  return `${sign}${formatClock(Math.abs(ms))}`;
}

/** `SC`, `SC SSF`, `HC`, `HC SSF`, as players write them. */
export function categoryLabel(c: RunCategory): string {
  return `${c.hardcore ? 'HC' : 'SC'}${c.ssf ? ' SSF' : ''}`;
}
