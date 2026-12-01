// Positions enabled overlay widgets (user prefs from the synced layout store, else widget
// defaults) and reports their rects as hit-regions, so only widgets capture the mouse.
// Edit mode: the whole window captures the mouse and widgets get drag/resize frames.
import { useEffect, useMemo, useState } from 'react';
import { dispatch, useSynced } from '@/core/sync';
import {
  type KeyedWidget,
  OVERLAY_LAYOUT_STORE,
  type OverlayLayoutState,
  type PlaceWidget,
  placeInViewport,
  resolutionKey,
  resolveWidgets,
  type WidgetPrefs,
} from '@/core/widgets';
import { type EditDraft, EditFrame } from '../edit/EditFrame';
import { EditToolbar } from '../edit/EditToolbar';
import { useViewport, useWidgetFrames } from './use-widget-frames';

const NO_PREFS: Record<string, WidgetPrefs> = {};
const NO_SIZE = { width: 0, height: 0 };
const NO_GATED: string[] = [];
const selectWidgets = (s: OverlayLayoutState) => s.widgets;
const selectEditing = (s: OverlayLayoutState) => s.editing === true;
const selectGated = (s: OverlayLayoutState) => s.gated;
const stopEditing = () => dispatch(OVERLAY_LAYOUT_STORE, 'setEditing', false);
const place = (payload: PlaceWidget) => dispatch(OVERLAY_LAYOUT_STORE, 'place', payload);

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
  const { frame, sizes } = useWidgetFrames(editing);
  const [draft, setDraft] = useState<({ key: string } & EditDraft) | undefined>();

  useEffect(() => {
    if (!editing) {
      setDraft(undefined);
      return;
    }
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
          const live = draft?.key === key ? draft : undefined;
          const scale = live?.scale ?? savedScale;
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
                <Component />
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
