// A map mod's three-way switch: avoid · either · want. A radio group with one tab stop; the arrow
// keys step the knob (Home and End jump to the ends), a click sets the stop under it.
import { Check, X } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import { cn } from '@/shared/ui';
import { MARK_STOPS, type ModMark, markForKey } from '../selection';

const STOP_LABEL = ['Avoid', 'Either', 'Want'] as const;
/** The knob's left edge per stop, px (track 92 wide, knob 28). */
const KNOB_LEFT = [2, 31, 60] as const;

const GLOW = {
  avoid: 'bg-danger shadow-[0_0_12px_color-mix(in_srgb,var(--color-danger)_55%,transparent)]',
  want: 'bg-success shadow-[0_0_12px_color-mix(in_srgb,var(--color-success)_55%,transparent)]',
} as const;

const TRACK =
  'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-danger)_20%,transparent),var(--color-bg)_36%,var(--color-bg)_64%,color-mix(in_srgb,var(--color-success)_20%,transparent))]';

export function ModSwitch({
  label,
  mark,
  onMark,
}: {
  /** The mod, for screen readers. */
  label: string;
  mark: ModMark | null;
  onMark: (mark: ModMark | null) => void;
}) {
  const at = MARK_STOPS.indexOf(mark);
  const stops = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent) => {
    const next = markForKey(mark, e.key);
    if (next === undefined) return;
    e.preventDefault();
    if (next !== mark) onMark(next);
    stops.current[MARK_STOPS.indexOf(next)]?.focus();
  };
  return (
    <span
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'relative grid h-[26px] w-[92px] shrink-0 grid-cols-3 rounded-full border border-border',
        TRACK,
      )}
    >
      <i
        aria-hidden="true"
        className={cn(
          'absolute top-[2px] h-5 w-7 rounded-[10px] transition-[left,background-color,box-shadow] duration-200 ease-out motion-reduce:transition-none',
          mark ? GLOW[mark] : 'bg-border',
        )}
        style={{ left: KNOB_LEFT[at] }}
      />
      {MARK_STOPS.map((stop, i) => {
        const on = stop === mark;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a stop under the sliding knob, not a bare radio input
          <button
            key={STOP_LABEL[i]}
            ref={(el) => {
              stops.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={STOP_LABEL[i]}
            title={STOP_LABEL[i]}
            tabIndex={on ? 0 : -1}
            onClick={() => !on && onMark(stop)}
            className={cn(
              'relative z-1 flex cursor-pointer items-center justify-center rounded-[10px] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
              stop === 'avoid' && (on ? 'text-bg' : 'text-danger/55 hover:text-danger'),
              stop === null && (on ? 'text-soft' : 'text-muted/60 hover:text-soft'),
              stop === 'want' && (on ? 'text-bg' : 'text-success/55 hover:text-success'),
            )}
          >
            {stop === 'avoid' && <X className="size-3.5" strokeWidth={3} aria-hidden="true" />}
            {stop === null && (
              <span className="size-1 rounded-full bg-current" aria-hidden="true" />
            )}
            {stop === 'want' && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
          </button>
        );
      })}
    </span>
  );
}
