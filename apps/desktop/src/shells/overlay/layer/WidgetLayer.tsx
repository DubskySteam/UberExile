// Positions enabled overlay widgets (user prefs from the synced layout store, else widget
// defaults) and reports their rects as hit-regions, so only widgets capture the mouse.
// Edit mode: the whole window captures the mouse and widgets get drag/resize frames. Outside it,
// a widget can still be moved by its own handle (startDrag); the window captures the mouse while
// the pointer is down.
import { useEffect, useMemo, useState } from 'react';
import { reportCrash } from '@/core/diagnostics';
import { dispatch, useSynced } from '@/core/sync';
import {
  type KeyedWidget,
  type MoveWidget,
  OVERLAY_LAYOUT_STORE,
  type OverlayLayoutState,
  type PlaceWidget,
  placeInViewport,
  resolutionKey,
  resolveWidgets,
  toFractions,
  type WidgetPrefs,
} from '@/core/widgets';
import { ErrorBoundary } from '@/shared/ui';
import { type EditDraft, EditFrame } from '../edit/EditFrame';
import { EditToolbar } from '../edit/EditToolbar';
import { useFreeDrag } from './use-free-drag';
import { useViewport, useWidgetFrames } from './use-widget-frames';

const NO_PREFS: Record<string, WidgetPrefs> = {};
const NO_SIZE = { width: 0, height: 0 };
const NO_GATED: string[] = [];
const selectWidgets = (s: OverlayLayoutState) => s.widgets;
const selectEditing = (s: OverlayLayoutState) => s.editing === true;
const selectGated = (s: OverlayLayoutState) => s.gated;
const stopEditing = () => dispatch(OVERLAY_LAYOUT_STORE, 'setEditing', false);
const place = (payload: PlaceWidget) => dispatch(OVERLAY_LAYOUT_STORE, 'place', payload);
const move = (payload: MoveWidget) => dispatch(OVERLAY_LAYOUT_STORE, 'move', payload);

export function WidgetLayer({ widgets }: { widgets: readonly KeyedWidget[] }) {
  const prefs = useSynced(OVERLAY_LAYOUT_STORE, selectWidgets) ?? NO_PREFS;
  const editing = useSynced(OVERLAY_LAYOUT_STORE, selectEditing) ?? false;
  // Features that don't support the current game keep their widgets hidden.
  const gated = useSynced(OVERLAY_LAYOUT_STORE, selectGated) ?? NO_GATED;
  const viewport = useViewport();
  const resolution = resolutionKey(viewport, window.devicePixelRatio);
  const placed = useMemo(
    () => resolveWidgets(widgets, prefs, resolution, gated),
    [widgets, prefs, resolution, gated],
  );
  const [draft, setDraft] = useState<({ key: string } & EditDraft) | undefined>();
  const drag = useFreeDrag((key, left, top) => {
    const size = sizes[key] ?? NO_SIZE;
    move({ key, resolution, ...toFractions(left, top, viewport, size) });
  });
  const { frame, sizes } = useWidgetFrames(editing || drag.dragging);
  // A dropped widget keeps its spot until the saved layout comes back from the main window.
  const { settled } = drag;
  useEffect(() => {
    if (prefs) settled();
  }, [prefs, settled]);

  useEffect(() => {
    if (!editing) {
      setDraft(undefined);
      return;
    }
    // The overlay is not focusable, so Esc normally reaches the global hold (game focused).
    // This listener only matters if the webview takes focus anyway.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopEditing();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing]);

  return (
    <>
      {editing && <EditToolbar onDone={stopEditing} />}
      {placed.map(
        ({ key, title, Component, position, opacity, scale: savedScale, passThrough }) => {
          const interactive = editing || !passThrough;
          const size = sizes[key] ?? NO_SIZE;
          const edit = draft?.key === key ? draft : undefined;
          const live = edit ?? (drag.live?.key === key ? drag.live : undefined);
          const scale = edit?.scale ?? savedScale;
          const at = placeInViewport(position, viewport, size);
          return (
            <div
              key={key}
              ref={frame(key, interactive)}
              data-widget={key}
              title={title}
              className={
                editing
                  ? 'pointer-events-auto absolute min-h-8 min-w-24'
                  : interactive
                    ? 'pointer-events-auto absolute'
                    : 'pointer-events-none absolute'
              }
              style={{
                left: live?.left ?? at.left,
                top: live?.top ?? at.top,
                opacity: opacity < 1 ? opacity : undefined,
              }}
            >
              {/* zoom (not transform) so the measured frame size and hit-region follow it. */}
              <div style={scale === 1 ? undefined : { zoom: scale }}>
                {/* A widget that breaks hides itself; the others keep running. */}
                <ErrorBoundary
                  fallback={() => null}
                  onError={(e, stack) => reportCrash(`overlay widget "${key}"`, e, stack)}
                >
                  <Component startDrag={drag.start(key, at)} />
                </ErrorBoundary>
              </div>
              {editing && (
                <EditFrame
                  title={title}
                  left={at.left}
                  top={at.top}
                  scale={savedScale}
                  size={size}
                  viewport={viewport}
                  onDraft={(d) => setDraft(d ? { key, ...d } : undefined)}
                  onCommit={(x, y, s) => place({ key, resolution, x, y, scale: s })}
                />
              )}
            </div>
          );
        },
      )}
    </>
  );
}
