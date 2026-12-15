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
}: HTMLAttributes<HTMLElement> & { title?: ReactNode; actions?: ReactNode; fill?: boolean }) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-lg border border-border bg-panel p-4',
        fill && 'flex min-h-0 flex-col',
        className,
      )}
      {...props}
    >
      {(title || actions) && (
        <header className={cn('mb-3 flex items-center justify-between gap-2', fill && 'shrink-0')}>
          <h2 className="font-title text-sm font-semibold tracking-wide text-accent uppercase">
            {title}
          </h2>
          {actions}
        </header>
      )}
      {fill ? <div className="min-h-0 flex-1 overflow-y-auto">{children}</div> : children}
    </section>
  );
}
