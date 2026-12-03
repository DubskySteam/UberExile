// Widget manager: a map of where every overlay widget sits over the game, next to the widgets
// grouped by tool (on/off, opacity, reset position). Boxes on the map can be dragged to move
// their widget, also while the game isn't running. Prefs live in app settings
// (`overlayWidgets`) and reach the overlay live through the synced layout store.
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
import { type Patch, WidgetList } from './WidgetList';

const EDIT_HOTKEY = `${ID}.edit-mode`;
const NO_GATED: string[] = [];
const EDIT_HINT =
  'Edit layout lets you drag and resize the widgets on top of the game. Press Esc or Done to save.';
// The overlay only shows while the game is in front, so edit mode waits there.
const EDIT_AWAY_HINT =
  'Edit mode is on: switch to the game to drag and resize the widgets on top of it. You can also drag them on the map here.';
const EDIT_NO_GAME_HINT =
  'Edit mode is on and shows over the game once it runs. Until then, drag the widgets on the map here.';

export function OverlaysPage() {
  const widgets = useOverlayWidgetCatalog((s) => s.widgets);
  const groups = useOverlayWidgetCatalog((s) => s.groups);
  const icons = useOverlayWidgetCatalog((s) => s.icons);
  const editing = overlayLayout.useStore((s) => s.editing);
  const gated = overlayLayout.useStore((s) => s.gated) ?? NO_GATED;
  const prefs = useSettings((s) => s.settings.overlayWidgets);
  const hotkey = useSettings((s) => s.settings.hotkeys[EDIT_HOTKEY]);
  const clientRect = useGameWindow((s) => s.clientRect);
  const gameState = useGameWindow((s) => s.state);
  const [selected, setSelected] = useState<string | null>(null);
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

  if (widgets.length === 0) {
    return (
      <EmptyState title="No overlay widgets">Features register widgets at startup.</EmptyState>
    );
  }

  const where = resolution.key?.replace('x', '×');
  const note = resolution.live
    ? `Your game window, ${where}.`
    : where
      ? `Game not running. Showing your layout for ${where}.`
      : 'Game not running. Showing the default positions.';

  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4">
      <p className="shrink-0 text-sm text-muted">
        Turn widgets on or off and drag them on the map to where they should sit over the game.
        Changes apply right away.
      </p>
      {error && <p className="shrink-0 text-sm text-danger">{error}</p>}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 @4xl:grid-cols-[3fr_2fr]">
        <Card title="Over the game" className="flex flex-col gap-3">
          <ScreenMap
            boxes={boxes}
            icons={icons}
            selected={selected}
            onSelect={setSelected}
            onMove={moveOnMap}
          />
          <MapKey />
          <p className="text-xs text-muted">{note}</p>
          {/* Edit mode sits at the bottom of the card, as the one action of this side. */}
          <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3">
            {/* Narrow windows keep the hint in the button's tooltip. */}
            {editing && gameState !== 'focused' ? (
              <p className="text-xs leading-snug text-accent">
                {gameState === 'notRunning' ? EDIT_NO_GAME_HINT : EDIT_AWAY_HINT}
              </p>
            ) : (
              <p className="hidden text-xs leading-snug text-muted @4xl:block">{EDIT_HINT}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="text-xs text-muted">
                {hotkey ? (
                  <>
                    Hotkey{' '}
                    <kbd className="rounded border border-border bg-panel-2 px-1.5 py-0.5 font-sans text-text">
                      {formatAccelerator(hotkey)}
                    </kbd>
                  </>
                ) : (
                  'No hotkey yet: set one on the Hotkeys page'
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
        </Card>
        <Card fill title="Widgets" className="min-h-0">
          <WidgetList
            widgets={widgets}
            groups={groups}
            icons={icons}
            gated={gated}
            selected={selected}
            onSelect={(key) => setSelected((k) => (k === key ? null : key))}
            onChange={change}
          />
        </Card>
      </div>
    </div>
  );
}
