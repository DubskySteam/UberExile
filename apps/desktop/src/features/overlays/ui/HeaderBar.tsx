// Page header: how many widgets are on, and Move widgets in the game (the overlay's edit mode).
import { useMemo } from 'react';
import { formatAccelerator } from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { useOverlayWidgetCatalog } from '@/core/widgets';
import { overlayLayout, setOverlayEditing } from '@/core/widgets/main';
import { Button, PageActions, PageChip } from '@/shared/ui';
import { ID } from '../id';
import { mapBoxes, widgetsOn } from '../screen-map';

const NO_GATED: string[] = [];
const EDIT_HOTKEY = `${ID}.edit-mode`;
const EDIT_HINT = 'Drag and resize the widgets on top of the game. Press Esc or Done to save.';

export function HeaderBar() {
  const widgets = useOverlayWidgetCatalog((s) => s.widgets);
  const prefs = useSettings((s) => s.settings.overlayWidgets);
  const gated = overlayLayout.useStore((s) => s.gated) ?? NO_GATED;
  const editing = overlayLayout.useStore((s) => s.editing);
  const hotkey = useSettings((s) => s.settings.hotkeys[EDIT_HOTKEY]);
  const { on, total } = useMemo(
    () => widgetsOn(mapBoxes(widgets, prefs, undefined, gated)),
    [widgets, prefs, gated],
  );
  return (
    <>
      {total > 0 && (
        <PageChip>
          <b className="font-mono">{on}</b> of {total} widgets on
        </PageChip>
      )}
      <PageActions
        primary={
          <Button
            variant={editing ? 'primary' : 'ghost'}
            title={hotkey ? `${EDIT_HINT} Hotkey: ${formatAccelerator(hotkey)}.` : EDIT_HINT}
            onClick={() => setOverlayEditing(!editing)}
          >
            {editing ? 'Done moving' : 'Move widgets in the game'}
          </Button>
        }
      />
    </>
  );
}
