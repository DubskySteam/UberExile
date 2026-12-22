import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

/**
 * `fill`: the card may shrink to the space its flex/grid parent gives it and its body scrolls
 * inside (page-fit rule, see PageLayout). Without a bounded parent it is as tall as its content.
 */
export function Card({
  title,
  actions,
  fill = false,
  className,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title?: ReactNode;
  actions?: ReactNode;
  fill?: boolean;
}) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-lg border border-border bg-panel p-4',
        fill && 'flex min-h-0 flex-col',
        className,
      )}
      {...props}
    >
      <CardHeader title={title} actions={actions} className={cn('mb-3', fill && 'shrink-0')} />
      {fill ? <div className="min-h-0 flex-1 overflow-y-auto">{children}</div> : children}
    </section>
  );
}

/**
 * A card's title: small gold capitals. Card, AnswerCard and ListRail draw it; use it directly for
 * a title inside a card's own layout.
 */
export function CardTitle({
  as: Tag = 'h2',
  className,
  children,
}: {
  as?: 'h2' | 'h3' | 'div';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        'min-w-0 truncate font-title text-[11px] font-semibold tracking-[0.1em] text-accent uppercase',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Title on the left, actions on the right (also without a title); nothing when both are empty. */
export function CardHeader({
  title,
  actions,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  if (!title && !actions) return null;
  return (
    <header className={cn('flex items-center justify-between gap-2', className)}>
      {/* Without a title an empty span keeps the actions on the right (no empty heading). */}
      {title ? <CardTitle>{title}</CardTitle> : <span />}
      {actions}
    </header>
  );
}
