// Overlay window root. Renders the enabled widgets of the overlay registry through WidgetLayer
// (layout and hit regions). Its state comes from the main window through the synced stores.
import { useOverlayTheme } from '@/core/theme';
import { WidgetLayer } from './layer/WidgetLayer';
import { WIDGETS } from './registry';

export function OverlayRoot() {
  useOverlayTheme();
  return (
    <div className="pointer-events-none fixed inset-0">
      {import.meta.env.DEV && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 rounded border border-accent/40 bg-bg/70 px-2 py-0.5 text-[11px] text-accent">
          UberExile overlay
        </div>
      )}
      <WidgetLayer widgets={WIDGETS} />
    </div>
  );
}
