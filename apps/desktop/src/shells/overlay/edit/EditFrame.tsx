// Edit mode: covers one widget with a drag surface and a resize corner. The live
// position/scale stays local while the pointer is down; the result is dispatched on release.
import { type PointerEvent as ReactPointerEvent, useRef } from 'react';
import type { Size } from '@/core/widgets';
import { resizeScale, toFractions } from '@/core/widgets';

export interface EditDraft {
  left: number;
  top: number;
  scale: number;
}

interface Props {
  title: string;
  left: number;
  top: number;
  scale: number;
  /** Current frame size (already scaled), CSS px. */
  size: Size;
  viewport: Size;
  onDraft(draft: EditDraft | null): void;
  onCommit(x: number, y: number, scale: number): void;
}

export function EditFrame({ title, left, top, scale, size, viewport, onDraft, onCommit }: Props) {
  // Everything a drag needs is captured on pointer-down: the live size changes while zooming.
  const drag = useRef<{
    mode: 'move' | 'resize';
    px: number;
    py: number;
    left: number;
    top: number;
    scale: number;
    base: Size;
  } | null>(null);
  const draft = useRef<EditDraft>({ left, top, scale });

  const start = (mode: 'move' | 'resize') => (e: ReactPointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const base = { width: size.width / scale, height: size.height / scale };
    drag.current = { mode, px: e.clientX, py: e.clientY, left, top, scale, base };
    draft.current = { left, top, scale };
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    draft.current =
      d.mode === 'move'
        ? { left: d.left + dx, top: d.top + dy, scale: d.scale }
        : { left: d.left, top: d.top, scale: resizeScale(d.base, d.scale, dx, dy) };
    onDraft(draft.current);
  };
  const end = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const { left: l, top: t, scale: s } = draft.current;
    const own = { width: d.base.width * s, height: d.base.height * s };
    const { x, y } = toFractions(l, t, viewport, own);
    onCommit(x, y, s);
    onDraft(null);
  };
  const handlers = { onPointerMove: move, onPointerUp: end, onPointerCancel: end };

  return (
    <div
      className="absolute inset-0 cursor-move rounded border-2 border-accent border-dashed bg-accent/10"
      title={title}
      onPointerDown={start('move')}
      {...handlers}
    >
      <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-bg/80 px-1 text-[11px] text-accent">
        {title}
        {scale !== 1 && ` · ${Math.round(scale * 100)}%`}
      </span>
      <div
        className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-sm bg-accent"
        onPointerDown={start('resize')}
        {...handlers}
      />
    </div>
  );
}
