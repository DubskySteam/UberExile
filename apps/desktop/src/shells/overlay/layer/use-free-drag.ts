// Moving a widget by its own handle, outside edit mode. The live spot stays local while the
// pointer is down (window listeners, so a fast drag never loses it); the release commits it once.
// The saved spot comes back from the main window a moment later, so the dropped spot is held
// until then (`settled`), or the widget would flash at its old place for a frame.
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

export interface FreeDrag {
  key: string;
  left: number;
  top: number;
}

/** Longest the dropped spot is held when no new layout arrives (e.g. the move was refused). */
const SETTLE_MS = 1000;

/**
 * `onDrop(key, left, top)` gets the final top-left in CSS px; not called for a press without a
 * move. `live` is the spot to draw (while dragging and until settled); `dragging` is only the
 * press itself (the window captures the mouse meanwhile).
 */
export function useFreeDrag(onDrop: (key: string, left: number, top: number) => void) {
  const [live, setLive] = useState<FreeDrag | null>(null);
  const [dragging, setDragging] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;

  const clearSettle = useCallback(() => {
    if (settle.current !== null) clearTimeout(settle.current);
    settle.current = null;
  }, []);

  // A drag still running when the layer unmounts must not leave listeners or timers behind.
  useEffect(
    () => () => {
      stop.current?.();
      clearSettle();
    },
    [clearSettle],
  );

  /** The saved layout changed: draw from it again (ignored while the pointer is down). */
  const settled = useCallback(() => {
    if (stop.current || settle.current === null) return;
    clearSettle();
    setLive(null);
  }, [clearSettle]);

  const start =
    (key: string, from: { left: number; top: number }) => (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || stop.current) return;
      e.preventDefault();
      e.stopPropagation();
      clearSettle();
      const px = e.clientX;
      const py = e.clientY;
      let last = from;
      const move = (ev: PointerEvent) => {
        last = { left: from.left + ev.clientX - px, top: from.top + ev.clientY - py };
        setLive({ key, ...last });
      };
      const finish = (commit: boolean) => () => {
        stop.current?.();
        setDragging(false);
        if (commit && (last.left !== from.left || last.top !== from.top)) {
          // Hold the dropped spot until the saved one arrives.
          settle.current = setTimeout(() => {
            settle.current = null;
            setLive(null);
          }, SETTLE_MS);
          drop.current(key, last.left, last.top);
        } else setLive(null);
      };
      const up = finish(true);
      const cancel = finish(false);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      stop.current = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        stop.current = null;
      };
      setDragging(true);
      setLive({ key, ...from });
    };

  return { live, dragging, start, settled };
}
