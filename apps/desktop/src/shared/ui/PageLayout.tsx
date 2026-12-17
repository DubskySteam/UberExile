import type { ComponentType, ReactNode } from 'react';
import { cn } from './cn';

/**
 * Root of every page. Encodes the page-fit rule: the page fills the
 * content area without page scroll at 1280×720. The body is a bounded flex column, so a
 * `<Card fill>` inside it shrinks and scrolls on its own. `scroll` is for Settings-like pages only.
 */
export function PageLayout({
  title,
  icon: Icon,
  badges,
  actions,
  scroll = false,
  className,
  children,
}: {
  title: ReactNode;
  icon?: ComponentType<{ size?: number; className?: string }>;
  badges?: ReactNode;
  actions?: ReactNode;
  scroll?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className="@container flex h-full min-h-0 min-w-0 flex-col gap-4">
      <header className="flex shrink-0 items-center gap-3">
        {Icon && <Icon className="text-accent" size={22} />}
        <h1 className="font-title text-xl font-semibold">{title}</h1>
        {badges}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </header>
      <div
        className={cn('flex min-h-0 flex-1 flex-col gap-4', scroll && 'overflow-y-auto', className)}
      >
        {children}
      </div>
    </section>
  );
}
