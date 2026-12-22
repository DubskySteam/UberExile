import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * One sentence that reads the page's numbers for the player, after a gold diamond. At most one
 * per page, built only from data the app already has.
 */
export function Insight({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn('text-[13px] leading-[1.45] text-soft', className)}>
      <span aria-hidden="true" className="mr-[7px] text-accent">
        ◆
      </span>
      {children}
    </p>
  );
}
