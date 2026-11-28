import type { ReactNode } from 'react';
import { cn } from './cn';

export interface SegmentedOption<T> {
  value: T;
  label: ReactNode;
  title?: string;
}

/** Row of toggle buttons; exactly one is active. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  className,
  'aria-label': ariaLabel,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <fieldset
      aria-label={ariaLabel}
      className={cn(
        'm-0 inline-flex min-w-0 overflow-hidden rounded-md border border-border p-0',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex items-center gap-1.5 border-l border-border px-3 py-1.5 text-sm transition duration-150 first:border-l-0 active:scale-95',
              active ? 'bg-accent text-bg' : 'bg-bg text-text hover:bg-panel-2',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </fieldset>
  );
}
