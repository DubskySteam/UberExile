// Small building blocks of the options card.
import type { ReactNode } from 'react';
import { Checkbox, Input, Segmented, type SegmentedOption, Select } from '@/shared/ui';

export function Option({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium tracking-wide text-muted uppercase">{label}</span>
      {children}
    </div>
  );
}

/** One of a few options: segmented, or a dropdown (`menu`) when there are too many for a row. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  menu = false,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  menu?: boolean;
}) {
  if (menu) {
    return (
      <Option label={label}>
        <Select
          size="sm"
          aria-label={label}
          value={value}
          onChange={(e) => {
            const picked = options.find((o) => o.value === e.currentTarget.value);
            if (picked) onChange(picked.value);
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Option>
    );
  }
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
      <div className="flex flex-col gap-1.5">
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
