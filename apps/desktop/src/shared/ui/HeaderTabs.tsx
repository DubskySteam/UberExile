// Views of one page, drawn in the page header as underlined tabs (the picked one in gold).
import type { ReactNode } from 'react';
import { cn } from './cn';

export interface HeaderTab<T extends string> {
  value: T;
  label: ReactNode;
}

export function HeaderTabs<T extends string>({
  value,
  onChange,
  tabs,
  'aria-label': ariaLabel,
}: {
  value: T;
  onChange(value: T): void;
  tabs: readonly HeaderTab<T>[];
  'aria-label': string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="ml-2 flex shrink-0 gap-[22px] self-end">
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.value)}
            className={cn(
              'border-b-2 px-0.5 pt-2 pb-[9px] text-sm whitespace-nowrap transition-colors',
              on
                ? 'border-accent font-semibold text-accent-strong'
                : 'border-transparent text-muted hover:text-text',
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
