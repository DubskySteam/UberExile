// Widget manager: the widgets grouped by tool on the left; on the right a map of where each one
// sits over the game, and under it everything about the picked widget (on/off, its own
// options, opacity, position, preview). Boxes on the map can be dragged to move their widget,
// also while the game isn't running. Prefs live in app settings (`overlayWidgets`) and reach
// the overlay live through the synced layout store.
import { useCallback, useMemo, useState } from 'react';
import { useGameWindow } from '@/core/game';
import { formatAccelerator } from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { patchWidgetPrefs, useOverlayWidgetCatalog, type WidgetPrefs } from '@/core/widgets';
import { overlayLayout, setOverlayEditing } from '@/core/widgets/main';
import { Button, Card, EmptyState } from '@/shared/ui';
import { ID } from '../id';
import { mapBoxes, mapResolution, placeFromMap } from '../screen-map';
import { MapKey, ScreenMap } from './ScreenMap';
import { WidgetDetail } from './WidgetDetail';
import { type Patch, WidgetList } from './WidgetList';

const EDIT_HOTKEY = `${ID}.edit-mode`;
const NO_GATED: string[] = [];
const EDIT_HINT =
  'Edit layout lets you drag and resize the widgets on top of the game. Press Esc or Done to save.';
// The overlay only shows while the game is in front, so edit mode waits there.
const EDIT_AWAY_HINT = 'Edit mode is on: switch to the game to drag and resize the widgets.';
const EDIT_NO_GAME_HINT = 'Edit mode is on and shows over the game once it runs.';

export function OverlaysPage() {
  const widgets = useOverlayWidgetCatalog((s) => s.widgets);
  const groups = useOverlayWidgetCatalog((s) => s.groups);
  const icons = useOverlayWidgetCatalog((s) => s.icons);
  const options = useOverlayWidgetCatalog((s) => s.settings);
  const editing = overlayLayout.useStore((s) => s.editing);
  const gated = overlayLayout.useStore((s) => s.gated) ?? NO_GATED;
  const prefs = useSettings((s) => s.settings.overlayWidgets);
  const clientRect = useGameWindow((s) => s.clientRect);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolution = mapResolution(clientRect, prefs);
  const boxes = useMemo(
    () => mapBoxes(widgets, prefs, resolution.key, gated),
    [widgets, prefs, resolution.key, gated],
  );

  const save = useCallback(
    (next: (prefs: Record<string, WidgetPrefs>) => Record<string, WidgetPrefs>) => {
      const { settings, update } = useSettings.getState();
      setError(null);
      update({ overlayWidgets: next(settings.overlayWidgets) }).catch((e: unknown) => {
        console.error('overlays: saving failed', e);
        setError('Saving failed. Try again.');
      });
    },
    [],
  );
  const change = useCallback(
    (key: string, patch: Patch) => save((prefs) => patchWidgetPrefs(prefs, key, patch)),
    [save],
  );
  const moveOnMap = useCallback(
    (key: string, left: number, top: number) =>
      save((prefs) => placeFromMap(prefs, key, resolution.key, left, top)),
    [save, resolution.key],
  );

  // One widget is always picked: the first until the user picks another.
  const widget = widgets.find((w) => w.key === picked) ?? widgets[0];
  if (!widget) {
    return (
      <EmptyState title="No overlay widgets">Features register widgets at startup.</EmptyState>
    );
  }
  const feature = widget.key.slice(0, widget.key.indexOf('.'));

  const where = resolution.key?.replace('x', '×');
  const note = resolution.live
    ? `Your game window, ${where}.`
    : where
      ? `Game not running. Showing your layout for ${where}.`
      : 'Game not running. Showing the default positions.';

  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4">
      <p className="shrink-0 text-sm text-muted">
        Pick a widget to set what it shows and where it sits over the game. Changes apply right
        away.
      </p>
      {error && <p className="shrink-0 text-sm text-danger">{error}</p>}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)] gap-4">
        <Card fill title="Widgets" className="px-2 py-3 [&>header]:px-2">
          <WidgetList
            widgets={widgets}
            groups={groups}
            icons={icons}
            settings={options}
            gated={gated}
            selected={widget.key}
            onSelect={setPicked}
            onChange={change}
          />
        </Card>
        <div className="flex min-h-0 flex-col gap-4">
          <Card className="grid shrink-0 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 py-3">
            <ScreenMap
              boxes={boxes}
              icons={icons}
              selected={widget.key}
              onSelect={setPicked}
              onMove={moveOnMap}
            />
            <div className="flex min-w-0 flex-col gap-2 text-xs">
              <h2 className="text-sm font-semibold tracking-wide text-accent uppercase">
                Over the game
              </h2>
              <p className="text-muted">{note} Drag a box to move its widget.</p>
              <MapKey className="flex-col" />
              <EditLayout editing={editing} />
            </div>
          </Card>
          <WidgetDetail
            widget={widget}
            tool={groups[feature] ?? feature}
            settings={options[widget.key]}
            gated={gated.includes(feature)}
            onChange={change}
          />
        </div>
      </div>
    </div>
  );
}

/** The edit-mode button and its hotkey, at the bottom of the map's side column. */
function EditLayout({ editing }: { editing: boolean }) {
  const hotkey = useSettings((s) => s.settings.hotkeys[EDIT_HOTKEY]);
  const gameState = useGameWindow((s) => s.state);
  return (
    <div className="mt-auto flex flex-col gap-2">
      {editing && gameState !== 'focused' && (
        <p className="leading-snug text-accent">
          {gameState === 'notRunning' ? EDIT_NO_GAME_HINT : EDIT_AWAY_HINT}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="text-muted">
          {hotkey ? (
            <>
              Hotkey{' '}
              <kbd className="rounded border border-border bg-panel-2 px-1.5 py-0.5 font-sans text-text">
                {formatAccelerator(hotkey)}
              </kbd>
            </>
          ) : (
            'No hotkey yet (Hotkeys page)'
          )}
        </span>
        <Button
          className="whitespace-nowrap"
          title={EDIT_HINT}
          variant={editing ? 'primary' : 'ghost'}
          onClick={() => setOverlayEditing(!editing)}
        >
          {editing ? 'Done editing' : 'Edit layout'}
        </Button>
      </div>
    </div>
  );
}
