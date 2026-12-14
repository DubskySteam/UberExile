// The widgets grouped by tool. Each row has its on/off switch; the selected row opens its
// opacity and position controls.
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { useSettings } from '@/core/settings';
import { type KeyedWidget, MIN_WIDGET_OPACITY, type WidgetPrefs } from '@/core/widgets';
import { Button, cn, Slider, Toggle } from '@/shared/ui';

export type Patch = { [K in keyof WidgetPrefs]?: WidgetPrefs[K] | undefined };
type Icon = ComponentType<{ className?: string }>;

const STASH_GRID = 'overlays.stash-grid';

export function WidgetList({
  widgets,
  groups,
  icons,
  gated,
  selected,
  onSelect,
  onChange,
}: {
  widgets: readonly KeyedWidget[];
  groups: Readonly<Record<string, string>>;
  icons: Readonly<Record<string, Icon>>;
  gated: readonly string[];
  selected: string | null;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {Object.entries(groups).map(([featureId, title]) => {
        const rows = widgets.filter((w) => w.key.startsWith(`${featureId}.`));
        if (rows.length === 0) return null;
        const Icon = icons[featureId];
        const off = gated.includes(featureId);
        return (
          <section key={featureId} aria-label={title}>
            <h3 className="mb-1 flex items-center gap-1.5 text-sm font-medium text-muted">
              {Icon && <Icon className="size-3.5" />}
              {title}
              {off && <span className="text-xs font-normal">· not in this game</span>}
            </h3>
            <ul className="flex flex-col gap-1">
              {rows.map((w) => (
                <WidgetRow
                  key={w.key}
                  widget={w}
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
  gated,
  active,
  onSelect,
  onChange,
}: {
  widget: KeyedWidget;
  gated: boolean;
  active: boolean;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  const prefs = useSettings((s) => s.settings.overlayWidgets[widget.key]);
  const enabled = prefs?.enabled ?? widget.defaultEnabled;
  const saved = prefs?.opacity ?? 1;
  // Local while dragging; saved (settings write + sync) only when the drag/key press ends.
  const [opacity, setOpacity] = useState(saved);
  useEffect(() => setOpacity(saved), [saved]);
  const commit = () => {
    if (opacity !== saved) onChange(widget.key, { opacity: opacity >= 1 ? undefined : opacity });
  };
  const moved = prefs?.x !== undefined || prefs?.y !== undefined || prefs?.at !== undefined;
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
        'rounded-md border px-3 py-2 transition-colors duration-150',
        active ? 'border-accent/60 bg-panel-2' : 'border-transparent hover:bg-panel-2/50',
        gated && 'opacity-60',
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          aria-expanded={active}
          onClick={() => onSelect(widget.key)}
        >
          <div className={cn('text-sm', enabled ? 'text-text' : 'text-muted')}>{widget.title}</div>
          {widget.description && (
            <div className="text-xs leading-snug text-muted">{widget.description}</div>
          )}
        </button>
        <Toggle
          label={`Show ${widget.title}`}
          checked={enabled}
          // Back to `undefined` when it matches the default, so prefs stay minimal.
          onChange={(on) =>
            onChange(widget.key, { enabled: on === widget.defaultEnabled ? undefined : on })
          }
        />
      </div>
      {active && (
        <div className="mt-2 flex flex-col gap-2 border-t border-border pt-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted">Opacity</span>
            <Slider
              aria-label={`${widget.title} opacity`}
              min={MIN_WIDGET_OPACITY}
              max={1}
              step={0.05}
              value={opacity}
              disabled={!enabled}
              onChange={(e) => setOpacity(Number(e.target.value))}
              onPointerUp={commit}
              onKeyUp={commit}
              onBlur={commit}
              className="min-w-0 flex-1"
            />
            <span className="w-10 text-right text-muted tabular-nums">
              {Math.round(opacity * 100)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {moved ? 'Moved in edit mode.' : 'At its default position.'}
            </span>
            <Button
              className="px-2 py-0.5 text-xs"
              disabled={!moved}
              onClick={() => onChange(widget.key, { x: undefined, y: undefined, at: undefined })}
            >
              Reset position
            </Button>
          </div>
          {widget.settingsInFeature && <FeatureSettingsLink widgetKey={widget.key} />}
          {widget.key === STASH_GRID && (
            <p className="text-xs leading-snug text-muted">
              Calibrate it once: open a normal stash tab, start edit mode, then drag and resize the
              grid until it covers the stash cells.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/** "More options in Settings": opens the widget's feature section (its id is the key prefix). */
function FeatureSettingsLink({ widgetKey }: { widgetKey: string }) {
  const go = useNav((s) => s.go);
  const featureId = widgetKey.slice(0, widgetKey.indexOf('.'));
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-muted">What it shows and its layout are in Settings.</span>
      <Button className="px-2 py-0.5 text-xs" onClick={() => go(BUILTIN_PAGES.settings, featureId)}>
        Open settings
      </Button>
    </div>
  );
}
