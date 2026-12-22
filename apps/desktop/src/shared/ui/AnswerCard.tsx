import type { HTMLAttributes, ReactNode } from 'react';
import { CardHeader } from './Card';
import { cn } from './cn';

/**
 * The page's answer: the one card that says what the page is for right now, in a gold frame with
 * two diamond studs on its top edge. One per page, above or beside the work it sums up.
 */
export function AnswerCard({
  title,
  actions,
  className,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, 'title'> & { title?: ReactNode; actions?: ReactNode }) {
  return (
    <section
      className={cn(
        'relative min-w-0 shrink-0 rounded-xl border border-accent/45 bg-linear-to-b from-panel-2 to-panel px-5.5 py-4 shadow-[0_18px_40px_rgb(0_0_0/0.35)]',
        className,
      )}
      {...props}
    >
      <Stud className="left-4" />
      <Stud className="right-4" />
      <CardHeader title={title} actions={actions} className="mb-2.5" />
      {children}
    </section>
  );
}

function Stud({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('absolute -top-1 size-[7px] rotate-45 bg-accent', className)}
    />
  );
}
