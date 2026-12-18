// Small building blocks of the options column.
import type { ReactNode } from 'react';
import { Checkbox, Input, Segmented, type SegmentedOption, Toggle } from '@/shared/ui';

export function Option({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium tracking-wide text-muted uppercase">{label}</span>
      {children}
    </div>
  );
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <Option label={label}>
      <Segmented
        aria-label={label}
        options={options}
        value={value}
        onChange={onChange}
        className="w-fit max-w-full flex-wrap"
      />
    </Option>
  );
}

/** Checkboxes for a set of sections; at least one stays on. */
export function Sections<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: readonly T[];
  onChange: (v: T[]) => void;
}) {
  const toggle = (v: T, on: boolean) => {
    const next = options.map((o) => o.value).filter((o) => (o === v ? on : value.includes(o)));
    if (next.length > 0) onChange(next);
  };
  return (
    <Option label={label}>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {options.map((o) => (
          <Checkbox
            key={o.value}
            size="sm"
            label={o.label}
            checked={value.includes(o.value)}
            onChange={(e) => toggle(o.value, e.currentTarget.checked)}
          />
        ))}
      </div>
    </Option>
  );
}

/** From / to day pickers for a custom range. */
export function DayRange({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="date"
        size="sm"
        aria-label="From"
        value={from}
        onChange={(e) => onChange({ from: e.currentTarget.value, to })}
      />
      <span className="text-muted">–</span>
      <Input
        type="date"
        size="sm"
        aria-label="To"
        value={to}
        onChange={(e) => onChange({ from, to: e.currentTarget.value })}
      />
    </div>
  );
}

/** A switch with its text on the left; clicking the text flips it too. */
export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the switch itself is the keyboard target. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the switch itself is the keyboard target. */}
      <span className="min-w-0 cursor-pointer select-none" onClick={() => onChange(!checked)}>
        {label}
      </span>
      <Toggle label={label} checked={checked} onChange={onChange} />
    </div>
  );
}
