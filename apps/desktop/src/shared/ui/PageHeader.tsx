import { Children, type ComponentType, type ReactNode } from 'react';
import { cn } from './cn';

/**
 * Page header row: icon, title, one live chip, then `children` (page tabs, anything that sits
 * left), then the page actions on the right with the primary action last.
 */
export function PageHeader({
  icon: Icon,
  title,
  chip,
  actions,
  primary,
  className,
  children,
}: {
  icon?: ComponentType<{ size?: number; className?: string }>;
  title: ReactNode;
  /** One live fact about the page (`<b>` marks the value). */
  chip?: ReactNode;
  actions?: ReactNode;
  /** The page's main action, drawn after `actions`. */
  primary?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header className={cn('flex min-h-[38px] shrink-0 items-center gap-3.5', className)}>
      {Icon && <Icon className="shrink-0 text-accent" size={22} />}
      <h1 className="font-title text-[21px] font-semibold whitespace-nowrap">{title}</h1>
      {chip !== undefined && <PageChip>{chip}</PageChip>}
      {Children.toArray(children).length > 0 && (
        <div className="flex min-w-0 flex-1 items-center gap-3.5">{children}</div>
      )}
      {(actions || primary) && <PageActions primary={primary}>{actions}</PageActions>}
    </header>
  );
}

/** The live chip in a page header, for headers built from parts. Wrap the value in `<b>`. */
export function PageChip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-[3px] text-xs whitespace-nowrap text-soft [&_b]:font-semibold [&_b]:text-text',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Right-aligned page actions; `primary` comes last. */
export function PageActions({ primary, children }: { primary?: ReactNode; children?: ReactNode }) {
  return (
    <div className="ml-auto flex shrink-0 items-center gap-3.5">
      {children}
      {primary}
    </div>
  );
}
