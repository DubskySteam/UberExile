// A miniature of the game window with a box for every overlay widget at its saved position.
// Boxes are buttons: clicking one picks the widget and shows its settings, dragging one (or
// the arrow keys) moves the widget. The live spot stays local until the pointer is released.
import {
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import { cn } from '@/shared/ui';
import { dragBox, type MapBox } from '../screen-map';

type Icon = ComponentType<{ className?: string }>;

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/** A press that moves less than this is a click (select), not a drag. */
const DRAG_THRESHOLD_PX = 4;
/** Arrow keys move a box by 1% of the window, 5% with Shift. */
const NUDGE = 0.01;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Drag {
  box: MapBox;
  px: number;
  py: number;
  /** Map size in CSS px at pointer-down. */
  w: number;
  h: number;
  moved: boolean;
}

// A faint 16:9 grid (16 × 9 cells) and a soft light in the middle, so the map reads as a screen.
const SURFACE = {
  backgroundImage: [
    'radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--color-panel-2) 80%, transparent), transparent 75%)',
    'linear-gradient(to right, color-mix(in srgb, var(--color-border) 45%, transparent) 1px, transparent 1px)',
    'linear-gradient(to bottom, color-mix(in srgb, var(--color-border) 45%, transparent) 1px, transparent 1px)',
  ].join(', '),
  backgroundSize: '100% 100%, 6.25% 100%, 100% 11.111%',
};

// Diagonal hatching for widgets the current game hides.
const HATCH = {
  backgroundImage:
    'repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-border) 60%, transparent) 0 4px, transparent 4px 9px)',
};

// A fine accent grid for draw-only regions (the stash highlight), which aren't panels.
const REGION = {
  backgroundImage: [
    'linear-gradient(to right, color-mix(in srgb, var(--color-accent) 18%, transparent) 1px, transparent 1px)',
    'linear-gradient(to bottom, color-mix(in srgb, var(--color-accent) 18%, transparent) 1px, transparent 1px)',
  ].join(', '),
  backgroundSize: '8.333% 8.333%',
};

/** What the box styles mean, next to the map. */
export function MapKey({ className }: { className?: string }) {
  const swatch = 'inline-block h-2.5 w-4 rounded-[2px] border align-middle';
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted', className)}>
      <li>
        <span className={cn(swatch, 'border-muted/50 bg-panel-2')} /> Shown
      </li>
      <li>
        <span className={cn(swatch, 'border-accent/50')} style={REGION} /> Highlight you click
        through
      </li>
      <li>
        <span className={cn(swatch, 'border-dashed border-border')} /> Off
      </li>
      <li>
        <span className={cn(swatch, 'border-dashed border-border')} style={HATCH} /> Not in this
        game
      </li>
    </ul>
  );
}

export function ScreenMap({
  boxes,
  icons,
  selected,
  onSelect,
  onMove,
}: {
  boxes: readonly MapBox[];
  icons: Readonly<Record<string, Icon>>;
  selected: string | null;
  onSelect(key: string): void;
  /** A box was dragged (or nudged) to a new top-left, as fractions of the window. */
  onMove(key: string, left: number, top: number): void;
}) {
  const surface = useRef<HTMLFieldSetElement>(null);
  const drag = useRef<Drag | null>(null);
  // A drag ends in a click on the same box; that click must not toggle the selection.
  const dragged = useRef(false);
  const [draft, setDraft] = useState<{ key: string; left: number; top: number } | null>(null);

  const spot = (d: Drag, e: ReactPointerEvent) =>
    dragBox(d.box, (e.clientX - d.px) / d.w, (e.clientY - d.py) / d.h);

  const down = (box: MapBox) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    // One drag at a time: a second pointer (touch) doesn't take over.
    if (drag.current) return;
    dragged.current = false;
    const rect = surface.current?.getBoundingClientRect();
    if (e.button !== 0 || !rect || rect.width === 0 || rect.height === 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      box,
      px: e.clientX,
      py: e.clientY,
      w: rect.width,
      h: rect.height,
      moved: false,
    };
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.px, e.clientY - d.py) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    setDraft({ key: d.box.key, ...spot(d, e) });
  };
  const up = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true;
    const at = spot(d, e);
    onSelect(d.box.key);
    // Settings update in memory at once, so the box doesn't jump back when the draft clears.
    if (at.left !== d.box.left || at.top !== d.box.top) onMove(d.box.key, at.left, at.top);
    setDraft(null);
  };
  const cancel = () => {
    drag.current = null;
    setDraft(null);
  };
  const nudge = (box: MapBox) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const dir = ARROWS[e.key];
    if (!dir) return;
    e.preventDefault();
    const step = e.shiftKey ? NUDGE * 5 : NUDGE;
    const at = dragBox(box, dir[0] * step, dir[1] * step);
    if (at.left !== box.left || at.top !== box.top) onMove(box.key, at.left, at.top);
  };

  return (
    <fieldset
      ref={surface}
      className="relative m-0 aspect-video w-full min-w-0 overflow-hidden rounded-md border border-border bg-bg p-0"
      style={SURFACE}
      aria-label="Where the widgets sit over the game. Drag a widget to move it."
    >
      {boxes.map((b) => {
        const Icon = icons[b.feature];
        const active = b.key === selected;
        const shown = b.enabled && !b.gated;
        const live = draft?.key === b.key ? draft : null;
        return (
          <button
            key={b.key}
            type="button"
            data-box={b.key}
            data-shown={shown}
            aria-pressed={active}
            aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
            title={`${b.gated ? `${b.title} (not available in this game)` : b.title}. Drag to move.`}
            onClick={() => {
              if (dragged.current) dragged.current = false;
              else onSelect(b.key);
            }}
            onPointerDown={down(b)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            onKeyDown={nudge(b)}
            style={{
              left: pct(live?.left ?? b.left),
              top: pct(live?.top ?? b.top),
              width: pct(b.width),
              height: pct(b.height),
              ...(b.gated ? HATCH : shown && b.passThrough ? REGION : undefined),
            }}
            className={cn(
              'absolute flex min-h-5 min-w-16 cursor-grab touch-none select-none gap-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent overflow-hidden rounded-sm border px-1.5 py-1 text-left text-[11px] leading-tight transition duration-150',
              // Regions label their bottom edge, so boxes drawn on top don't cover the name.
              b.passThrough ? 'items-end' : 'items-start',
              shown && b.passThrough && 'border-accent/40 text-muted hover:border-accent/70',
              shown &&
                !b.passThrough &&
                'border-muted/50 bg-panel-2/85 text-text hover:border-accent/70',
              !shown && 'border-dashed border-border bg-bg/40 text-muted hover:border-muted',
              active &&
                'z-10 border-solid border-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_25%,transparent)]',
              live && 'z-20 cursor-grabbing border-solid border-accent shadow-lg',
            )}
          >
            {Icon && <Icon className={cn('size-3 shrink-0', shown ? 'text-accent' : '')} />}
            <span className="truncate">{b.title}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
