import {
  cleanCustomMark,
  type GlyphStatus,
  type Mark,
  type MarkId,
} from '@uberexile/domain/stash-names';
import type { ReactNode } from 'react';
import { cn, Input } from '@/shared/ui';

/** Small red dot on a glyph nobody has checked in game yet. */
export function UntestedDot() {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-danger"
    />
  );
}

/** Section heading of the theme card, with its controls on the right. */
export function ThemeHeading({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h3 className="flex-1 text-[11px] tracking-[0.1em] text-muted uppercase">{label}</h3>
      {children}
    </div>
  );
}

/** One side's marks: a grid of the table marks plus a field for a typed-in one. */
export function MarkPicker({
  label,
  marks,
  side,
  value,
  custom,
  status,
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
  status(id: MarkId): GlyphStatus;
  /** Greyed while the right side mirrors the left one (still clickable: a pick ends mirroring). */
  dimmed?: boolean;
  /** Controls next to the heading (the Mirror checkbox). */
  extra?: ReactNode;
  onPick: (id: MarkId) => void;
  onCustom: (text: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <ThemeHeading label={label}>
        {extra}
        <Input
          size="sm"
          aria-label={`Your own ${side} mark`}
          placeholder="your own"
          width="w-24"
          className={cn('text-center', custom && 'border-accent')}
          value={custom}
          onChange={(e) => onCustom(cleanCustomMark(e.target.value))}
        />
      </ThemeHeading>
      <div className={cn('grid grid-cols-12 gap-1', dimmed && 'opacity-55')}>
        {marks.map((m) => {
          const on = !custom && m.id === value;
          const glyph = m[side];
          const untested = status(m.id) === 'untested';
          const name = glyph ? `Mark ${glyph}` : 'No mark';
          return (
            <button
              key={m.id}
              type="button"
              aria-label={untested ? `${name} (not tested in game)` : name}
              title={untested ? 'Not tested in game yet' : undefined}
              aria-pressed={on}
              onClick={() => onPick(m.id)}
              className={cn(
                'relative h-7 rounded border text-[15px] transition hover:border-accent',
                on ? 'border-accent bg-panel-2' : 'border-border bg-bg',
              )}
            >
              <span className="block overflow-hidden">
                {glyph || <span className="text-sm text-muted">–</span>}
              </span>
              {untested && <UntestedDot />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
