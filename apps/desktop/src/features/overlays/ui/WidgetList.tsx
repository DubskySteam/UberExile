// The rail: every widget with its tool and a one-line summary of its options (or Off), and its
// on/off switch. Picking a row shows the widget's settings under the map.
import type { ComponentType } from 'react';
import { useSettings } from '@/core/settings';
import type { KeyedWidget, WidgetPrefs, WidgetSettings } from '@/core/widgets';
import { ListItem, ListRail, Toggle } from '@/shared/ui';

export type Patch = { [K in keyof WidgetPrefs]?: WidgetPrefs[K] | undefined };

export function WidgetList({
  widgets,
  groups,
  settings,
  gated,
  selected,
  onSelect,
  onChange,
}: {
  widgets: readonly KeyedWidget[];
  groups: Readonly<Record<string, string>>;
  settings: Readonly<Record<string, WidgetSettings>>;
  gated: readonly string[];
  selected: string;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  // Grouped by tool in the tools' order, as the overlay's own menus are.
  const ordered = Object.keys(groups).flatMap((id) =>
    widgets.filter((w) => w.key.startsWith(`${id}.`)),
  );
  return (
    <ListRail aria-label="Widgets" title="Widgets" className="min-h-0">
      {ordered.map((w) => {
        const feature = w.key.slice(0, w.key.indexOf('.'));
        return (
          <WidgetRow
            key={w.key}
            widget={w}
            tool={groups[feature] ?? feature}
            Summary={settings[w.key]?.Summary}
            gated={gated.includes(feature)}
            active={w.key === selected}
            onSelect={onSelect}
            onChange={onChange}
          />
        );
      })}
    </ListRail>
  );
}

function WidgetRow({
  widget,
  tool,
  Summary,
  gated,
  active,
  onSelect,
  onChange,
}: {
  widget: KeyedWidget;
  tool: string;
  Summary: ComponentType | undefined;
  gated: boolean;
  active: boolean;
  onSelect(key: string): void;
  onChange(key: string, patch: Patch): void;
}) {
  const enabled = useSettings(
    (s) => s.settings.overlayWidgets[widget.key]?.enabled ?? widget.defaultEnabled,
  );
  const state = gated ? (
    'Not in this game'
  ) : !enabled ? (
    'Off'
  ) : Summary ? (
    <Summary />
  ) : (
    widget.summary
  );
  return (
    <ListItem
      picked={active}
      onPick={() => onSelect(widget.key)}
      className={gated ? 'opacity-60' : undefined}
      label={<span className={enabled ? undefined : 'text-soft'}>{widget.title}</span>}
      detail={
        <>
          {tool} · {state}
        </>
      }
      trailing={
        <Toggle
          label={`Show ${widget.title}`}
          checked={enabled}
          // Back to `undefined` when it matches the default, so prefs stay minimal.
          onChange={(on) =>
            onChange(widget.key, { enabled: on === widget.defaultEnabled ? undefined : on })
          }
        />
      }
    />
  );
}
