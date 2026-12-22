// The picked widget's settings under the map: its switch, what it shows (the feature's own
// options) and how it sits on screen (opacity, position, a live preview).
import { type ReactNode, useEffect, useState } from 'react';
import { useSettings } from '@/core/settings';
import { type KeyedWidget, MIN_WIDGET_OPACITY, type WidgetSettings } from '@/core/widgets';
import { Button, Card, Slider, Toggle } from '@/shared/ui';
import type { Patch } from './WidgetList';

export function WidgetDetail({
  widget,
  tool,
  settings,
  gated,
  onChange,
}: {
  widget: KeyedWidget;
  /** The feature it belongs to, by title. */
  tool: string;
  settings: WidgetSettings | undefined;
  gated: boolean;
  onChange(key: string, patch: Patch): void;
}) {
  const prefs = useSettings((s) => s.settings.overlayWidgets[widget.key]);
  const enabled = prefs?.enabled ?? widget.defaultEnabled;
  const Options = settings?.Options;
  const Preview = settings?.Preview;
  return (
    <Card
      aria-label={`${widget.title} settings`}
      title={widget.title}
      actions={<span className="text-xs text-muted">{tool} widget</span>}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex shrink-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-soft">Show it over the game</p>
          {widget.description && (
            <p className="text-xs leading-snug text-muted">{widget.description}</p>
          )}
          {gated && (
            <p className="text-xs text-accent">Not in this game: switch the game to show it.</p>
          )}
        </div>
        <Toggle
          label={`Show ${widget.title}`}
          checked={enabled}
          onChange={(on) =>
            onChange(widget.key, { enabled: on === widget.defaultEnabled ? undefined : on })
          }
        />
      </div>
      <div className="@container mt-3 min-h-0 flex-1 overflow-y-auto border-t border-border pt-3 text-sm">
        <div className="grid gap-x-6 gap-y-4 @xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Section title="It shows">
            {Options ? (
              <Options />
            ) : (
              <p className="text-xs text-muted">Nothing to set: it shows what its tool finds.</p>
            )}
          </Section>
          <Section title="On screen">
            <Placement widget={widget} enabled={enabled} onChange={onChange} />
            {Preview && (
              <>
                <h4 className="mt-1 text-xs tracking-wide text-muted uppercase">Preview</h4>
                <Preview />
              </>
            )}
          </Section>
        </div>
      </div>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2.5">
      <h3 className="text-xs tracking-wide text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Opacity and "reset position". */
function Placement({
  widget,
  enabled,
  onChange,
}: {
  widget: KeyedWidget;
  enabled: boolean;
  onChange(key: string, patch: Patch): void;
}) {
  const prefs = useSettings((s) => s.settings.overlayWidgets[widget.key]);
  const saved = prefs?.opacity ?? 1;
  // Local while dragging; saved (settings write + sync) only when the drag/key press ends.
  const [opacity, setOpacity] = useState(saved);
  useEffect(() => setOpacity(saved), [saved]);
  const commit = () => {
    if (opacity !== saved) onChange(widget.key, { opacity: opacity >= 1 ? undefined : opacity });
  };
  const moved = prefs?.x !== undefined || prefs?.y !== undefined || prefs?.at !== undefined;
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="w-14 text-muted">Opacity</span>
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
    </>
  );
}
