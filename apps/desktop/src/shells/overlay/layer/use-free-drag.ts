// Moving a widget by its own handle, outside edit mode. The live spot stays local while the
// pointer is down (window listeners, so a fast drag never loses it); the release commits it once.
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';

export interface FreeDrag {
  key: string;
  left: number;
  top: number;
}

/** `onDrop(key, left, top)` gets the final top-left in CSS px; not called for a press without a move. */
export function useFreeDrag(onDrop: (key: string, left: number, top: number) => void) {
  const [live, setLive] = useState<FreeDrag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;

  // A drag still running when the layer unmounts must not leave window listeners behind.
  useEffect(() => () => stop.current?.(), []);

  const start =
    (key: string, from: { left: number; top: number }) => (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || stop.current) return;
      e.preventDefault();
      e.stopPropagation();
      const px = e.clientX;
      const py = e.clientY;
      let last = from;
      const move = (ev: PointerEvent) => {
        last = { left: from.left + ev.clientX - px, top: from.top + ev.clientY - py };
        setLive({ key, ...last });
      };
      const finish = (commit: boolean) => () => {
        stop.current?.();
        setLive(null);
        if (commit && (last.left !== from.left || last.top !== from.top))
          drop.current(key, last.left, last.top);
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
      setLive({ key, ...from });
    };

  return { live, start };
}
