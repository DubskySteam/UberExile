import type { ReactNode } from 'react';
import { cn } from './cn';

/** Number tile: small uppercase label, large mono value, optional muted line under it. */
export function Stat({
  label,
  value,
  extra,
  valueClassName,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  extra?: ReactNode;
  /** e.g. `text-danger`, `text-success`. */
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn('rounded-lg border border-border bg-panel px-4 py-3', className)}>
      <div className="text-muted text-xs uppercase tracking-wide">{label}</div>
      <div className={cn('font-mono text-2xl', valueClassName)}>{value}</div>
      {extra && <div className="text-muted text-xs">{extra}</div>}
    </div>
  );
}
