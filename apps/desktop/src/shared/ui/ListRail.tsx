import type { HTMLAttributes, ReactNode } from 'react';
import { CardHeader } from './Card';
import { cn } from './cn';

/**
 * Pick-and-read layout: a full-height list column (`rail`, usually a `ListRail`) and the answer
 * and details beside it, stacked in a column. Fills the rest of the page; both sides scroll on
 * their own, never the page.
 */
export function RailLayout({
  rail,
  side = 'left',
  className,
  children,
}: {
  rail: ReactNode;
  side?: 'left' | 'right';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4',
        side === 'left'
          ? 'grid-cols-[minmax(16rem,30%)_minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)_minmax(16rem,30%)]',
        className,
      )}
    >
      {side === 'left' && rail}
      <div className="flex min-h-0 min-w-0 flex-col gap-4">{children}</div>
      {side === 'right' && rail}
    </div>
  );
}

/**
 * The list column: title and actions on top, then optional tools (a search, a filter), the list
 * (`ListItem`s, group titles) scrolling in the middle, an optional footer pinned to the bottom.
 */
export function ListRail({
  title,
  actions,
  tools,
  footer,
  className,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title?: ReactNode;
  actions?: ReactNode;
  tools?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex min-h-0 min-w-0 flex-col gap-2.5 rounded-lg border border-border bg-panel p-3.5',
        className,
      )}
      {...props}
    >
      <CardHeader title={title} actions={actions} className="min-h-[22px] shrink-0" />
      {tools && <div className="flex shrink-0 flex-col items-start gap-2">{tools}</div>}
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">{children}</div>
      {footer && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{footer}</div>}
    </section>
  );
}

/**
 * One row of a rail: a label, an optional trailing value (small mono, muted unless it sets its own
 * colour) and an optional second line. The whole row picks it; a control in `trailing` stays
 * clickable on its own.
 */
export function ListItem({
  picked,
  onPick,
  leading,
  label,
  trailing,
  detail,
  title,
  className,
  children,
}: {
  picked: boolean;
  onPick(): void;
  /** Before the label, e.g. a toggle; stays clickable on its own. */
  leading?: ReactNode;
  label: ReactNode;
  trailing?: ReactNode;
  detail?: ReactNode;
  title?: string;
  className?: string;
  /** More lines under the detail. */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative flex min-w-0 shrink-0 flex-col gap-0.5 rounded-[9px] border px-3 py-2.5 transition-colors',
        picked ? 'border-accent/45 bg-panel-2' : 'border-transparent hover:bg-panel-2/60',
        className,
      )}
    >
      <div className="flex min-w-0 items-baseline gap-2">
        {leading !== undefined && (
          <span className="relative flex shrink-0 self-center">{leading}</span>
        )}
        {/* The button's ::after covers the row, so a click anywhere on it picks the row. */}
        <button
          type="button"
          onClick={onPick}
          aria-current={picked || undefined}
          title={title}
          className="min-w-0 flex-1 truncate text-left font-semibold outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
        >
          {label}
        </button>
        {trailing !== undefined && (
          <span className="relative ml-auto shrink-0 font-mono text-xs text-muted">{trailing}</span>
        )}
      </div>
      {detail && <span className="truncate text-xs text-muted">{detail}</span>}
      {children}
    </div>
  );
}
