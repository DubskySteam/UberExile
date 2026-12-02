// Widget manager: every overlay widget from the registry with enabled, opacity and
// "reset position". Prefs live in app settings (`overlayWidgets`) and reach the overlay
// live through the synced layout store, so changes apply without restart.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '@/core/settings';
import {
  type KeyedWidget,
  MIN_WIDGET_OPACITY,
  patchWidgetPrefs,
  useOverlayWidgetCatalog,
  type WidgetPrefs,
} from '@/core/widgets';
import { overlayLayout, setOverlayEditing } from '@/core/widgets/main';
import { Button, Card, Checkbox, EmptyState, Slider } from '@/shared/ui';

type Patch = { [K in keyof WidgetPrefs]?: WidgetPrefs[K] | undefined };

export function OverlaysPage() {
  const widgets = useOverlayWidgetCatalog((s) => s.widgets);
  const groups = useOverlayWidgetCatalog((s) => s.groups);
  const editing = overlayLayout.useStore((s) => s.editing);
  const [error, setError] = useState<string | null>(null);

  const change = useCallback((key: string, patch: Patch) => {
    const { settings, update } = useSettings.getState();
    setError(null);
    update({ overlayWidgets: patchWidgetPrefs(settings.overlayWidgets, key, patch) }).catch(
      (e: unknown) => {
        console.error('overlays: saving failed', e);
        setError('Saving failed. Try again.');
      },
    );
  }, []);

  if (widgets.length === 0) {
    return (
      <EmptyState title="No overlay widgets">Features register widgets at startup.</EmptyState>
    );
  }

  // One card with a heading per feature (fits the page; long lists scroll inside).
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Choose which widgets the overlay shows over the game. Changes apply immediately. To move
          or resize widgets, switch to the game and use edit mode (button or hotkey).
        </p>
        <Button variant={editing ? 'primary' : 'ghost'} onClick={() => setOverlayEditing(!editing)}>
          {editing ? 'Done editing' : 'Edit layout'}
        </Button>
      </div>
      {error && <p className="shrink-0 text-sm text-danger">{error}</p>}
      <Card fill className="flex-1" title="Widgets">
        <div className="flex flex-col gap-3">
          {Object.entries(groups).map(([featureId, title]) => {
            const rows = widgets.filter((w) => w.key.startsWith(`${featureId}.`));
            if (rows.length === 0) return null;
            return (
              <section key={featureId}>
                <h3 className="text-xs text-muted uppercase tracking-wide">{title}</h3>
                <ul className="flex flex-col divide-y divide-border">
                  {rows.map((w) => (
                    <WidgetRow key={w.key} widget={w} onChange={change} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function WidgetRow({
  widget,
  onChange,
}: {
  widget: KeyedWidget;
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
  return (
    <li className="flex flex-wrap items-center gap-4 py-2 text-sm">
      <Checkbox
        className="min-w-48 flex-1"
        label={widget.title}
        checked={enabled}
        // Back to `undefined` when it matches the default, so prefs stay minimal.
        onChange={(e) =>
          onChange(widget.key, {
            enabled: e.target.checked === widget.defaultEnabled ? undefined : e.target.checked,
          })
        }
      />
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
          className="w-32"
        />
        <span className="w-10 text-right text-muted tabular-nums">
          {Math.round(opacity * 100)}%
        </span>
      </div>
      <Button
        className="px-2 py-0.5 text-xs"
        disabled={!moved}
        onClick={() => onChange(widget.key, { x: undefined, y: undefined, at: undefined })}
      >
        Reset position
      </Button>
    </li>
  );
}
