// The widgets grouped by tool: each row has its name, a one-line summary of its options and its
// on/off switch. Picking a row shows the widget's settings next to the map.
import { type ComponentType, useEffect, useRef } from 'react';
import { useSettings } from '@/core/settings';
import type { KeyedWidget, WidgetPrefs, WidgetSettings } from '@/core/widgets';
import { cn, Toggle } from '@/shared/ui';

export type Patch = { [K in keyof WidgetPrefs]?: WidgetPrefs[K] | undefined };
type Icon = ComponentType<{ className?: string }>;

export function WidgetList({
  widgets,
  groups,
  icons,
  settings,
  gated,
  selected,
  onSelect,
  onChange,
}: {
  widgets: readonly KeyedWidget[];
  groups: Readonly<Record<string, string>>;
  icons: Readonly<Record<string, Icon>>;
  settings: Readonly<Record<string, WidgetSettings>>;
  gated: readonly string[];
  selected: string;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {Object.entries(groups).map(([featureId, title]) => {
        const rows = widgets.filter((w) => w.key.startsWith(`${featureId}.`));
        if (rows.length === 0) return null;
        const Icon = icons[featureId];
        const off = gated.includes(featureId);
        return (
          <section key={featureId} aria-label={title}>
            <h3 className="mb-0.5 flex items-center gap-1.5 px-2 text-xs tracking-wide text-muted uppercase">
              {Icon && <Icon className="size-3" />}
              {title}
              {off && <span className="normal-case">· not in this game</span>}
            </h3>
            <ul className="flex flex-col gap-0.5">
              {rows.map((w) => (
                <WidgetRow
                  key={w.key}
                  widget={w}
                  Summary={settings[w.key]?.Summary}
                  gated={off}
                  active={w.key === selected}
                  onSelect={onSelect}
                  onChange={onChange}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function WidgetRow({
  widget,
  Summary,
  gated,
  active,
  onSelect,
  onChange,
}: {
  widget: KeyedWidget;
  Summary: ComponentType | undefined;
  gated: boolean;
  active: boolean;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  const enabled = useSettings(
    (s) => s.settings.overlayWidgets[widget.key]?.enabled ?? widget.defaultEnabled,
  );
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!active) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [active]);

  return (
    <li
      ref={ref}
      data-widget-row={widget.key}
      className={cn(
        'flex items-center gap-3 rounded-md border px-2 py-1.5 transition-colors duration-150',
        active ? 'border-accent/60 bg-panel-2' : 'border-transparent hover:bg-panel-2/50',
        gated && 'opacity-60',
      )}
    >
      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        aria-pressed={active}
        onClick={() => onSelect(widget.key)}
      >
        <div className={cn('truncate text-sm', enabled ? 'text-text' : 'text-muted')}>
          {widget.title}
        </div>
        <div className="truncate text-xs text-muted">
          {enabled ? Summary ? <Summary /> : widget.summary : 'Off'}
        </div>
      </button>
      <Toggle
        label={`Show ${widget.title}`}
        checked={enabled}
        // Back to `undefined` when it matches the default, so prefs stay minimal.
        onChange={(on) =>
          onChange(widget.key, { enabled: on === widget.defaultEnabled ? undefined : on })
        }
      />
    </li>
  );
}
