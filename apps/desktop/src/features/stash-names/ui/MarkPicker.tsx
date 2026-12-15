import { cleanCustomMark, type Mark, type MarkId } from '@uberexile/domain/stash-names';
import type { ReactNode } from 'react';
import { cn, Input } from '@/shared/ui';

/** One side's marks: a grid of the table marks plus a field for a typed-in one. */
export function MarkPicker({
  label,
  marks,
  side,
  value,
  custom,
  dimmed = false,
  extra,
  onPick,
  onCustom,
}: {
  label: string;
  marks: readonly Mark[];
  side: 'left' | 'right';
  value: MarkId;
  custom: string;
  /** Greyed while the right side mirrors the left one (still clickable: a pick ends mirroring). */
  dimmed?: boolean;
  /** Controls next to the heading (the Mirror checkbox). */
  extra?: ReactNode;
  onPick: (id: MarkId) => void;
  onCustom: (text: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-xs font-semibold text-muted">{label}</h3>
        {extra}
        <Input
          aria-label={`Your own ${side} mark`}
          placeholder="your own"
          width="w-24"
          className={cn('py-0.5 text-center', custom && 'border-accent')}
          value={custom}
          onChange={(e) => onCustom(cleanCustomMark(e.target.value))}
        />
      </div>
      <div className={cn('grid grid-cols-12 gap-1', dimmed && 'opacity-55')}>
        {marks.map((m) => {
          const on = !custom && m.id === value;
          const glyph = m[side];
          return (
            <button
              key={m.id}
              type="button"
              aria-label={glyph ? `Mark ${glyph}` : 'No mark'}
              aria-pressed={on}
              onClick={() => onPick(m.id)}
              className={cn(
                'h-7 overflow-hidden rounded border text-base transition hover:border-accent',
                on ? 'border-accent bg-panel-2' : 'border-border bg-bg',
              )}
            >
              {glyph || <span className="text-sm text-muted">∅</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
