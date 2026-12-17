import type { GameId } from '@uberexile/domain';
import {
  composeName,
  mark,
  styleStatus,
  usableMarks,
  usableStyles,
  usableThemes,
} from '@uberexile/domain/stash-names';
import { Card, Checkbox, cn } from '@/shared/ui';
import { activeTheme, applyTheme, glyphWarning, rightMarkId, type ThemeState } from '../theme';
import { MarkPicker } from './MarkPicker';

/** Theme presets, then the parts they set: left mark, letters, right mark. */
export function ThemePanel({
  game,
  theme,
  onChange,
}: {
  game: GameId;
  theme: ThemeState;
  onChange: (patch: Partial<ThemeState>) => void;
}) {
  const active = activeTheme(theme);
  const warning = glyphWarning(game, theme);
  // Glyphs known not to show in this game are never offered.
  const marks = usableMarks(game);
  return (
    <Card
      fill
      title="Theme"
      actions={<span className="text-xs text-accent-strong">{active?.label ?? 'Custom'}</span>}
    >
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {usableThemes(game).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === active?.id}
              onClick={() => onChange(applyTheme(t))}
              className={cn(
                'flex min-w-0 flex-col items-start rounded-md border px-2.5 py-1 text-left transition hover:border-accent',
                t.id === active?.id ? 'border-accent bg-panel-2' : 'border-border bg-bg',
              )}
            >
              <span className="text-[11px] text-muted">{t.label}</span>
              <span className="w-full truncate text-[15px]">
                {composeName('Currency', t.style, mark(t.left).left, mark(t.right).right)}
              </span>
            </button>
          ))}
        </div>
        <MarkPicker
          label="Left mark"
          marks={marks}
          side="left"
          value={theme.left}
          custom={theme.customLeft}
          onPick={(left) => onChange({ left, customLeft: '' })}
          onCustom={(customLeft) => onChange({ customLeft })}
        />
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold text-muted">Letters</h3>
          <div className="flex gap-1">
            {usableStyles(game).map((st) => {
              const risky = st.astral && styleStatus(game, st.id) !== 'tested';
              const title = risky ? `${st.label} (may not render in game)` : st.label;
              return (
                <button
                  key={st.id}
                  type="button"
                  title={title}
                  aria-label={title}
                  aria-pressed={st.id === theme.style}
                  onClick={() => onChange({ style: st.id })}
                  className={cn(
                    'h-9 min-w-0 flex-1 rounded border text-base transition hover:border-accent',
                    st.id === theme.style ? 'border-accent bg-panel-2' : 'border-border bg-bg',
                    risky && 'text-accent-strong',
                  )}
                >
                  {st.apply('Aa')}
                </button>
              );
            })}
          </div>
        </div>
        <MarkPicker
          label="Right mark"
          marks={marks}
          side="right"
          value={rightMarkId(theme)}
          custom={theme.mirror ? '' : theme.customRight}
          dimmed={theme.mirror}
          extra={
            <Checkbox
              size="sm"
              label="Mirror"
              className="text-xs text-muted"
              checked={theme.mirror}
              onChange={(e) =>
                onChange({ mirror: e.target.checked, right: theme.left, customRight: '' })
              }
            />
          }
          onPick={(right) => onChange({ right, mirror: false, customRight: '' })}
          onCustom={(customRight) => onChange({ customRight, mirror: false })}
        />
        {warning && <p className="text-xs text-accent-strong">{warning}</p>}
      </div>
    </Card>
  );
}
