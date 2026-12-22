import type { ComponentType, ReactNode } from 'react';
import { cn } from './cn';
import { PageHeader } from './PageHeader';

/**
 * Root of every page. Encodes the page-fit rule: the page fills the
 * content area without page scroll at 1280×720. The body is a bounded flex column, so a
 * `<Card fill>` inside it shrinks and scrolls on its own. `scroll` is for Settings-like pages only.
 * The header props are PageHeader's (`badges` are its middle part).
 */
export function PageLayout({
  title,
  icon,
  chip,
  badges,
  actions,
  primary,
  scroll = false,
  className,
  children,
}: {
  title: ReactNode;
  icon?: ComponentType<{ size?: number; className?: string }>;
  chip?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
  primary?: ReactNode;
  scroll?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className="@container flex h-full min-h-0 min-w-0 flex-col gap-4">
      <PageHeader icon={icon} title={title} chip={chip} actions={actions} primary={primary}>
        {badges}
      </PageHeader>
      <div
        className={cn('flex min-h-0 flex-1 flex-col gap-4', scroll && 'overflow-y-auto', className)}
      >
        {children}
      </div>
    </section>
  );
}
