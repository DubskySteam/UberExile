import { THEMES, type ThemeId } from '@/core/theme';
import { cn } from '@/shared/ui';

/**
 * One live preview tile per theme; each tile is scoped to its own palette via `data-theme`.
 * One row of compact tiles when the card is wide enough (description in the tooltip), else 3 columns.
 */
export function ThemePicker({
  value,
  onChange,
}: {
  value: ThemeId;
  onChange: (theme: ThemeId) => void;
}) {
  return (
    <div className="@container">
      <fieldset
        aria-label="Theme"
        className="m-0 grid min-w-0 grid-cols-3 gap-3 border-0 p-0 @2xl:grid-cols-6 @2xl:gap-2"
      >
        {THEMES.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              data-theme={t.id}
              aria-pressed={active}
              title={t.description}
              onClick={() => onChange(t.id)}
              className={cn(
                'flex flex-col gap-2 rounded-lg border bg-bg p-2 text-left transition duration-150 active:scale-[0.98]',
                active ? 'border-accent ring-1 ring-accent' : 'border-border hover:border-muted',
              )}
            >
              <div className="flex h-14 gap-1.5 rounded-md border border-border bg-panel p-1.5 @2xl:h-11">
                <div className="flex w-1/4 flex-col gap-1 rounded-sm bg-panel-2 p-1">
                  <span className="h-1.5 rounded-full bg-accent" />
                  <span className="h-1.5 rounded-full bg-muted/50" />
                  <span className="h-1.5 rounded-full bg-muted/50" />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <span className="h-1.5 w-3/4 rounded-full bg-text/80" />
                  <span className="h-1.5 w-1/2 rounded-full bg-muted/60" />
                  <span className="h-3 w-10 rounded-sm bg-accent" />
                </div>
              </div>
              <div className="px-0.5">
                <div className={cn('text-sm font-medium', active ? 'text-accent' : 'text-text')}>
                  {t.label}
                </div>
                <div className="text-xs text-muted @2xl:hidden">{t.description}</div>
              </div>
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
