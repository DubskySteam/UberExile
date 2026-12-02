// Form primitives. Use these instead of raw <input>/<select> so every control looks and focuses
// the same (legacy had the same class string copied into three places).
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId } from 'react';
import { cn } from './cn';

const CONTROL =
  'rounded-md border bg-bg text-text outline-none transition focus:border-accent disabled:opacity-50';
/** Border colour; one class only, since `cn` doesn't merge conflicting classes. */
const border = (invalid?: boolean) => (invalid ? 'border-danger' : 'border-border');
const SIZES = { md: 'px-3 py-1.5 text-sm', sm: 'px-1.5 py-0.5 text-xs' } as const;
type Size = keyof typeof SIZES;

/**
 * `width` replaces the default `w-full` (e.g. `w-20` for a small number box); `invalid` draws the
 * error border.
 */
export function Input({
  size = 'md',
  width = 'w-full',
  invalid,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'width'> & {
  size?: Size;
  width?: string;
  invalid?: boolean;
}) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(CONTROL, border(invalid), SIZES[size], width, className)}
      {...props}
    />
  );
}

export function Textarea({
  size = 'md',
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { size?: Size }) {
  return (
    <textarea className={cn(CONTROL, border(), SIZES[size], 'w-full', className)} {...props} />
  );
}

/** Range input in the accent colour. Width comes from `className`. */
export function Slider({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <input type="range" className={cn('accent-accent disabled:opacity-50', className)} {...props} />
  );
}

export function Select({
  size = 'md',
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { size?: Size }) {
  return <select className={cn(CONTROL, border(), SIZES[size], className)} {...props} />;
}

/**
 * Checkbox with its label. `sm` is the compact inline form: inherits the text size, and `children`
 * follow the label inside it (e.g. a number box that belongs to the option). Without a `label`,
 * only the box renders (no `hint` or `children`); give it an `aria-label`. `title` is a tooltip
 * on the whole label.
 */
export function Checkbox({
  label,
  hint,
  size = 'md',
  className,
  children,
  title,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> & {
  label?: ReactNode;
  hint?: ReactNode;
  size?: Size;
  children?: ReactNode;
}) {
  const box = size === 'sm' ? 'size-3.5' : 'mt-0.5 size-4';
  if (label === undefined)
    return (
      <input
        type="checkbox"
        title={title}
        className={cn(box, 'shrink-0 accent-accent', className)}
        {...props}
      />
    );
  if (size === 'sm')
    return (
      <label className={cn('flex cursor-pointer items-center gap-1.5', className)} title={title}>
        <input type="checkbox" className={cn(box, 'shrink-0 accent-accent')} {...props} />
        {label}
        {children}
      </label>
    );
  return (
    <label className={cn('flex cursor-pointer items-start gap-2 text-sm', className)} title={title}>
      <input type="checkbox" className={cn(box, 'shrink-0 accent-accent')} {...props} />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
      {children}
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
