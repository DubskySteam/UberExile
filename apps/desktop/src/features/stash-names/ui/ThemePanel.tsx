import type { GameId } from '@uberexile/domain';
import {
  composeName,
  mark,
  markStatus,
  styleStatus,
  usableMarks,
  usableStyles,
  usableThemes,
} from '@uberexile/domain/stash-names';
import { Card, Checkbox, cn } from '@/shared/ui';
import { activeTheme, applyTheme, rightMarkId, type ThemeState } from '../theme';
import { MarkPicker, ThemeHeading, UntestedDot } from './MarkPicker';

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
  // Glyphs known not to show in this game are never offered.
  const marks = usableMarks(game);
  const status = (id: Parameters<typeof markStatus>[1]) => markStatus(game, id);
  return (
    <Card
      fill
      title="Theme"
      actions={<span className="text-xs text-accent">{active?.label ?? 'Custom'}</span>}
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-6 gap-1.5">
          {usableThemes(game).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === active?.id}
              onClick={() => onChange(applyTheme(t))}
              className={cn(
                'flex min-w-0 flex-col items-center gap-0.5 rounded-md border px-1 py-1.5 transition hover:border-accent',
                t.id === active?.id ? 'border-accent bg-panel-2' : 'border-border bg-bg',
              )}
            >
              <span className="w-full truncate text-center text-xs">
                {composeName('Map', t.style, mark(t.left).left, mark(t.right).right)}
              </span>
              <span className="text-[11px] text-muted">{t.label}</span>
            </button>
          ))}
        </div>
        <MarkPicker
          label="Left mark"
          marks={marks}
          side="left"
          value={theme.left}
          custom={theme.customLeft}
          status={status}
          onPick={(left) => onChange({ left, customLeft: '' })}
          onCustom={(customLeft) => onChange({ customLeft })}
        />
        <div className="flex flex-col gap-1.5">
          <ThemeHeading label="Letters" />
          <div className="grid grid-cols-6 gap-1">
            {usableStyles(game).map((st) => {
              const untested = styleStatus(game, st.id) === 'untested';
              const title = untested ? `${st.label} (not tested in game yet)` : st.label;
              return (
                <button
                  key={st.id}
                  type="button"
                  title={title}
                  aria-label={title}
                  aria-pressed={st.id === theme.style}
                  onClick={() => onChange({ style: st.id })}
                  className={cn(
                    'relative h-8 min-w-0 rounded border text-[15px] transition hover:border-accent',
                    st.id === theme.style ? 'border-accent bg-panel-2' : 'border-border bg-bg',
                  )}
                >
                  {st.apply('Abc')}
                  {untested && <UntestedDot />}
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
          status={status}
          dimmed={theme.mirror}
          extra={
            <Checkbox
              size="sm"
              label="Mirror"
              className="text-xs text-soft"
              checked={theme.mirror}
              onChange={(e) =>
                onChange({ mirror: e.target.checked, right: theme.left, customRight: '' })
              }
            />
          }
          onPick={(right) => onChange({ right, mirror: false, customRight: '' })}
          onCustom={(customRight) => onChange({ customRight, mirror: false })}
        />
      </div>
    </Card>
  );
}
