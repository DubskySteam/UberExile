// Settings → General → Font. Picking a font only previews it: the sample on the right is scoped
// to it through `data-font`, and the whole app switches when the user presses "Use this font".
// With `live` (the quick start) a pick applies right away and there is no button.
import { useEffect, useState } from 'react';
import { FONTS, type FontId } from '@/core/theme';
import { Button, cn } from '@/shared/ui';

export function FontPicker({
  value,
  onChange,
  live = false,
}: {
  value: FontId;
  onChange: (font: FontId) => void;
  live?: boolean;
}) {
  const [picked, setPicked] = useState<FontId>(value);
  // Follow a font applied elsewhere (another settings view, a reset).
  useEffect(() => setPicked(value), [value]);
  const label = FONTS.find((f) => f.id === picked)?.label ?? picked;
  const inUse = picked === value;
  return (
    <div className="@container">
      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <fieldset
          aria-label="Font"
          className={cn(
            'm-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0 @xl:grid-cols-3',
            live && 'content-start',
          )}
        >
          {FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              data-font={f.id}
              aria-pressed={f.id === picked}
              title={f.description}
              onClick={() => {
                setPicked(f.id);
                if (live) onChange(f.id);
              }}
              className={cn(
                'flex min-w-0 flex-col gap-0.5 rounded-lg border bg-bg px-3 py-2 text-left transition duration-150 active:scale-[0.98]',
                f.id === picked
                  ? 'border-accent ring-1 ring-accent'
                  : 'border-border hover:border-muted',
              )}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate font-title text-base text-text">{f.label}</span>
                {f.id === value && !live && (
                  <span className="shrink-0 text-[11px] text-accent">In use</span>
                )}
              </span>
              <span className="truncate text-xs text-muted">{f.description}</span>
            </button>
          ))}
        </fieldset>
        <div className="flex min-w-0 flex-col gap-3">
          <FontSample font={picked} />
          <div className={cn('flex items-center justify-between gap-3', live && 'hidden')}>
            <span aria-live="polite" className="text-xs text-muted">
              {inUse ? `${label} is in use.` : 'Only this preview changes until you apply it.'}
            </span>
            <Button variant="primary" disabled={inUse} onClick={() => onChange(picked)}>
              Use this font
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A slice of the app in `font`: a page title, a trade card, session numbers, a card title. */
function FontSample({ font }: { font: FontId }) {
  return (
    <figure
      data-font={font}
      aria-label="Font preview"
      className="m-0 flex flex-col gap-3 rounded-lg border border-border bg-bg p-4"
    >
      <div className="flex items-baseline gap-3">
        <h3 className="font-title text-xl font-semibold">Trade Manager</h3>
        <span className="text-xs text-muted">Open · 3</span>
      </div>
      <div className="flex flex-col gap-1 rounded-md border border-border bg-panel p-3">
        <div className="flex justify-between text-xs text-muted">
          <span>
            <span className="font-semibold text-text">Buyer</span> · 2m ago
          </span>
          <span className="text-accent">in area</span>
        </div>
        <p className="font-title text-lg font-semibold text-rarity-rare">
          Doom Spiral Vaal Regalia
        </p>
        <p className="text-lg text-divine tabular-nums">
          5 divine <span className="text-sm text-muted">· 1,240 chaos</span>
        </p>
        <p className="text-xs text-muted">Stash tab "~price", left 1, top 2</p>
      </div>
      <p className="text-sm tabular-nums">
        <span className="text-muted">Lv</span> 92 · 0 <span className="text-muted">deaths</span> ·{' '}
        <span className="text-accent">7.4 maps per hour</span> · 0123456789 · Il1 O0
      </p>
      <h4 className="font-title text-sm font-semibold tracking-wide text-accent uppercase">
        Over the game
      </h4>
    </figure>
  );
}
