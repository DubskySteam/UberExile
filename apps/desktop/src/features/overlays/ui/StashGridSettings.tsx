// The stash highlight has nothing to pick; its settings say how to calibrate it.
import type { WidgetSettings } from '@/core/widgets';

function Options() {
  return (
    <p className="text-xs leading-snug text-muted">
      Calibrate it once: open a normal stash tab, start edit mode, then drag and resize the grid
      until it covers the stash cells.
    </p>
  );
}

export const stashGridSettings: WidgetSettings = { Options };
