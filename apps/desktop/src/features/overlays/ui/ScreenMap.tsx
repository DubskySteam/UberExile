// A miniature of the game window with a box for every overlay widget at its saved position.
// Boxes are buttons: clicking one selects the widget in the list next to it.
import type { ComponentType } from 'react';
import { cn } from '@/shared/ui';
import type { MapBox } from '../screen-map';

type Icon = ComponentType<{ className?: string }>;

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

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

/** What the box styles mean, under the map. */
export function MapKey() {
  const swatch = 'inline-block h-2.5 w-4 rounded-[2px] border align-middle';
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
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
}: {
  boxes: readonly MapBox[];
  icons: Readonly<Record<string, Icon>>;
  selected: string | null;
  onSelect(key: string): void;
}) {
  return (
    <fieldset
      className="relative m-0 aspect-video w-full min-w-0 overflow-hidden rounded-md border border-border bg-bg p-0"
      style={SURFACE}
      aria-label="Where the widgets sit over the game"
    >
      {boxes.map((b) => {
        const Icon = icons[b.feature];
        const active = b.key === selected;
        const shown = b.enabled && !b.gated;
        return (
          <button
            key={b.key}
            type="button"
            data-box={b.key}
            data-shown={shown}
            aria-pressed={active}
            title={b.gated ? `${b.title} (not available in this game)` : b.title}
            onClick={() => onSelect(b.key)}
            style={{
              left: pct(b.left),
              top: pct(b.top),
              width: pct(b.width),
              height: pct(b.height),
              ...(b.gated ? HATCH : shown && b.passThrough ? REGION : undefined),
            }}
            className={cn(
              'absolute flex min-h-5 min-w-16 gap-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent overflow-hidden rounded-sm border px-1.5 py-1 text-left text-[11px] leading-tight transition duration-150',
              // Regions label their bottom edge, so boxes drawn on top don't cover the name.
              b.passThrough ? 'items-end' : 'items-start',
              shown && b.passThrough && 'border-accent/40 text-muted hover:border-accent/70',
              shown &&
                !b.passThrough &&
                'border-muted/50 bg-panel-2/85 text-text hover:border-accent/70',
              !shown && 'border-dashed border-border bg-bg/40 text-muted hover:border-muted',
              active &&
                'z-10 border-solid border-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_25%,transparent)]',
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
