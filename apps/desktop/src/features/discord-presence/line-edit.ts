// Edits to the two presence lines: a part one place left or right (the ‹ › buttons), or a part
// dropped on a line or back among the parts not shown. A part is on at most one line.
import type { PresenceFields, PresencePart } from '@uberexile/domain/presence';

export type LineKey = 'details' | 'state';
type Lines = Pick<PresenceFields, LineKey>;

/** The part one place left (`-1`) or right (`1`) on its line; unchanged at either end. */
export function movePart<T extends Lines>(
  show: T,
  key: LineKey,
  part: PresencePart,
  step: -1 | 1,
): T {
  const line = show[key];
  const i = line.indexOf(part);
  const j = i + step;
  const other = line[j];
  if (i < 0 || other === undefined) return show;
  const next = [...line];
  next[i] = other;
  next[j] = part;
  return { ...show, [key]: next };
}

/**
 * The part taken off wherever it was and put on line `to`, before `before` (at the end when that
 * is missing or not on the line); `to` null leaves it off both lines. Dropped right before
 * itself it stays where it is.
 */
export function placePart<T extends Lines>(
  show: T,
  part: PresencePart,
  to: LineKey | null,
  before: PresencePart | null = null,
): T {
  if (before === part) return show;
  const next = {
    ...show,
    details: show.details.filter((p) => p !== part),
    state: show.state.filter((p) => p !== part),
  };
  if (to === null) return next;
  const line = next[to];
  const at = before === null ? -1 : line.indexOf(before);
  next[to] = at < 0 ? [...line, part] : [...line.slice(0, at), part, ...line.slice(at)];
  return next;
}
