// Settings → General: the theme as six chips with each theme's own accent, and the font as a
// dropdown with a line of game text in the picked font.
import { FONTS, type FontId, THEMES, type ThemeId } from '@/core/theme';
import { cn, Select } from '@/shared/ui';

export function ThemeChips({
  value,
  onChange,
}: {
  value: ThemeId;
  onChange: (theme: ThemeId) => void;
}) {
  return (
    <fieldset aria-label="Theme" className="m-0 grid grid-cols-3 gap-2 border-0 p-0">
      {THEMES.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            title={t.description}
            onClick={() => onChange(t.id)}
            className={cn(
              'flex h-[30px] min-w-0 items-center gap-2 rounded-[7px] border px-2.5 text-[13px] transition-colors',
              on
                ? 'border-accent bg-panel-2 font-semibold'
                : 'border-border bg-bg hover:border-muted',
            )}
          >
            {/* Scoped to the theme's own palette, so the dot shows its accent. */}
            <span data-theme={t.id} className="size-3 shrink-0 rounded-full bg-accent" />
            <span className="truncate">{t.label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}

export function FontSelect({
  value,
  onChange,
}: {
  value: FontId;
  onChange: (font: FontId) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Select
        size="sm"
        aria-label="Font"
        value={value}
        onChange={(e) => {
          const font = FONTS.find((f) => f.id === e.currentTarget.value);
          if (font) onChange(font.id);
        }}
      >
        {FONTS.map((f) => (
          <option key={f.id} value={f.id} title={f.description}>
            {f.label}
          </option>
        ))}
      </Select>
      <p data-font={value} className="truncate text-[13px] text-soft">
        Gale Loop, Two-Stone Ring · 28 chaos
      </p>
    </div>
  );
}
