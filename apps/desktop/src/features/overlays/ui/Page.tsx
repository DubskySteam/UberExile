// Widget manager: every widget on the left; on the right a map of where each one sits
// over the game (drag a box to move its widget, also while the game isn't running) with what to
// do about it, and under it everything about the picked widget. Prefs live in app settings
// (`overlayWidgets`) and reach the overlay live through the synced layout store.
import { useCallback, useMemo, useState } from 'react';
import { useGameWindow } from '@/core/game';
import { useSettings } from '@/core/settings';
import { patchWidgetPrefs, useOverlayWidgetCatalog, type WidgetPrefs } from '@/core/widgets';
import { overlayLayout } from '@/core/widgets/main';
import { AnswerCard, Button, CardTitle, EmptyState, Insight, RailLayout } from '@/shared/ui';
import {
  asideSpot,
  firstOverlap,
  type MapResolution,
  mapBoxes,
  mapResolution,
  placeFromMap,
  resetPositions,
} from '../screen-map';
import { ScreenMap } from './ScreenMap';
import { WidgetDetail } from './WidgetDetail';
import { type Patch, WidgetList } from './WidgetList';

const NO_GATED: string[] = [];
// The overlay only shows while the game is in front, so moving widgets waits there.
const EDIT_AWAY_HINT = 'Switch to the game to drag and resize the widgets.';
const EDIT_NO_GAME_HINT = 'The widgets show for moving once the game runs.';

/** "1920 × 1080 · your game window", or what the map shows while the game isn't running. */
function whereLine(resolution: MapResolution): string {
  const where = resolution.key?.replace('x', ' × ');
  if (resolution.live) return `${where} · your game window`;
  return where ? `${where} · your last layout, the game isn't running` : 'Default positions';
}

export function OverlaysPage() {
  const widgets = useOverlayWidgetCatalog((s) => s.widgets);
  const groups = useOverlayWidgetCatalog((s) => s.groups);
  const icons = useOverlayWidgetCatalog((s) => s.icons);
  const options = useOverlayWidgetCatalog((s) => s.settings);
  const editing = overlayLayout.useStore((s) => s.editing);
  const gated = overlayLayout.useStore((s) => s.gated) ?? NO_GATED;
  const prefs = useSettings((s) => s.settings.overlayWidgets);
  const clientRect = useGameWindow((s) => s.clientRect);
  const gameState = useGameWindow((s) => s.state);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolution = mapResolution(clientRect, prefs);
  const boxes = useMemo(
    () => mapBoxes(widgets, prefs, resolution.key, gated),
    [widgets, prefs, resolution.key, gated],
  );
  const overlap = firstOverlap(boxes);
  const aside = overlap ? asideSpot(boxes, overlap[1], overlap[0]) : null;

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
  const resetAll = () => save((prefs) => resetPositions(prefs, widgets));

  // One widget is always picked: the first until the user picks another.
  const widget = widgets.find((w) => w.key === picked) ?? widgets[0];
  if (!widget) {
    return (
      <EmptyState title="No overlay widgets">Features register widgets at startup.</EmptyState>
    );
  }
  const feature = widget.key.slice(0, widget.key.indexOf('.'));
  const moved = resetPositions(prefs, widgets) !== prefs;

  return (
    <RailLayout
      rail={
        <WidgetList
          widgets={widgets}
          groups={groups}
          settings={options}
          gated={gated}
          selected={widget.key}
          onSelect={setPicked}
          onChange={change}
        />
      }
    >
      <AnswerCard
        aria-label="Over the game"
        className="grid shrink-0 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5"
      >
        <ScreenMap
          boxes={boxes}
          icons={icons}
          selected={widget.key}
          onSelect={setPicked}
          onMove={moveOnMap}
        />
        <div className="flex min-w-0 flex-col gap-2 text-[13px]">
          <CardTitle as="h2">Over the game</CardTitle>
          <p className="text-xs text-muted">{whereLine(resolution)}</p>
          {overlap && (
            <Insight>
              {overlap[0].title} and {overlap[1].title} overlap when both are open.{' '}
              {aside ? 'Move one of them aside.' : 'Drag one of them aside on the map.'}
            </Insight>
          )}
          {editing && gameState !== 'focused' && (
            <p className="text-xs leading-snug text-accent">
              {gameState === 'notRunning' ? EDIT_NO_GAME_HINT : EDIT_AWAY_HINT}
            </p>
          )}
          {error && <p className="text-xs text-danger">{error}</p>}
          <div className="mt-auto flex flex-col gap-2">
            {overlap && aside && (
              <Button
                variant="primary"
                className="h-9 justify-center"
                onClick={() => moveOnMap(overlap[1].key, aside.left, aside.top)}
              >
                Move {overlap[1].title}
              </Button>
            )}
            <Button
              className="h-9 justify-center"
              disabled={!moved}
              title="Every widget back to where it starts, in every resolution. Sizes stay."
              onClick={resetAll}
            >
              Reset positions
            </Button>
          </div>
        </div>
      </AnswerCard>
      <WidgetDetail
        widget={widget}
        tool={groups[feature] ?? feature}
        settings={options[widget.key]}
        gated={gated.includes(feature)}
        onChange={change}
      />
    </RailLayout>
  );
}
