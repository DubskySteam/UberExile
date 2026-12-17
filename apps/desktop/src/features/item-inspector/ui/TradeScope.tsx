// Refine panel scope row: what the search covers besides the mods. Category comes from
// the item class; base, item level and level requirement are opt-in.
import type { ParsedItem } from '@uberexile/domain/item';
import { baseTypeKnown, type TradeSearchOptions } from '@uberexile/domain/market';
import { Checkbox, cn, Input } from '@/shared/ui';

/** Whole levels from 1; empty or invalid → null (no filter). */
const toNumber = (v: string): number | null => {
  const n = Math.floor(Number(v));
  return v === '' || !Number.isFinite(n) || n < 1 ? null : n;
};

function Toggle({
  label,
  checked,
  disabled,
  title,
  onChange,
  children,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  title?: string;
  onChange: (checked: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <Checkbox
      size="sm"
      label={label}
      className={cn(disabled && 'text-muted')}
      title={title}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    >
      {children}
    </Checkbox>
  );
}

export function TradeScope({
  item,
  options,
  onChange,
}: {
  item: ParsedItem;
  options: TradeSearchOptions;
  onChange: (options: TradeSearchOptions) => void;
}) {
  const set = (patch: Partial<TradeSearchOptions>) => onChange({ ...options, ...patch });
  const { ilvl, reqLevel } = options;
  const baseOk = baseTypeKnown(item);
  return (
    <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-border/70 px-2.5 py-2 text-sm">
      <span className="w-full text-xs text-muted">
        {options.category ? `Any ${item.itemClass ?? 'item'}` : 'Class unknown'} · {item.rarity}
      </span>
      <Toggle
        label={baseOk ? `Same base (${item.baseType})` : 'Same base'}
        checked={options.matchBase && baseOk}
        disabled={!baseOk}
        title={baseOk ? undefined : 'A magic item name holds its affixes, so the base is unknown.'}
        onChange={(matchBase) => set({ matchBase })}
      />
      <Toggle
        label="Item level ≥"
        checked={ilvl.enabled}
        onChange={(enabled) => set({ ilvl: { ...ilvl, enabled } })}
      >
        <Input
          type="number"
          size="sm"
          width="w-14"
          min={1}
          step={1}
          value={ilvl.min ?? ''}
          disabled={!ilvl.enabled}
          onChange={(e) => set({ ilvl: { ...ilvl, min: toNumber(e.target.value) } })}
          className="text-right font-mono"
          aria-label="Minimum item level"
        />
      </Toggle>
      <Toggle
        label="Level req ≤"
        checked={reqLevel.enabled}
        onChange={(enabled) => set({ reqLevel: { ...reqLevel, enabled } })}
      >
        <Input
          type="number"
          size="sm"
          width="w-14"
          min={1}
          step={1}
          value={reqLevel.max ?? ''}
          disabled={!reqLevel.enabled}
          onChange={(e) => set({ reqLevel: { ...reqLevel, max: toNumber(e.target.value) } })}
          className="text-right font-mono"
          aria-label="Maximum required level"
        />
      </Toggle>
    </div>
  );
}
