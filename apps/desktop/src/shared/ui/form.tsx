// Form primitives. Use these instead of raw <input>/<select> so every control looks and focuses
// the same (legacy had the same class string copied into three places).
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { useId } from 'react';
import { cn } from './cn';

const CONTROL =
  'rounded-md border border-border bg-bg text-text outline-none transition focus:border-accent disabled:opacity-50';
const SIZES = { md: 'px-3 py-1.5 text-sm', sm: 'px-1.5 py-0.5 text-xs' } as const;
type Size = keyof typeof SIZES;

export function Input({
  size = 'md',
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { size?: Size }) {
  return <input className={cn(CONTROL, SIZES[size], 'w-full', className)} {...props} />;
}

export function Select({
  size = 'md',
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { size?: Size }) {
  return <select className={cn(CONTROL, SIZES[size], className)} {...props} />;
}

export function Checkbox({
  label,
  hint,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2 text-sm', className)}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-accent" {...props} />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/** On/off switch for settings that take effect immediately. */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition disabled:opacity-50',
        checked ? 'border-accent bg-accent' : 'border-border bg-panel-2',
      )}
    >
      <span
        className={cn(
          'inline-block size-3.5 rounded-full transition',
          checked ? 'translate-x-4.5 bg-bg' : 'translate-x-0.5 bg-muted',
        )}
      />
    </button>
  );
}

/** Label + control + optional hint/error. `children` receives the id to put on the control. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}
