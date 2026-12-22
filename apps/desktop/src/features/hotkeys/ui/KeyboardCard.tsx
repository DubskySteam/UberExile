// The answer card: the picked category's keys lit on a keyboard, other categories' keys dimmed,
// a legend, and one line (a key two actions share, else the F-keys still free).
import { AnswerCard, cn, Insight } from '@/shared/ui';
import { KEYBOARD, type KeyLight } from '../keyboard';

const UNITS = 4; // grid columns per key unit, so 1.25 and 2.75 wide keys stay whole

const LIGHT: Record<KeyLight | 'none', string> = {
  picked: 'border-accent bg-accent font-semibold text-bg',
  pickedMod: 'border-accent bg-accent/10 text-accent',
  other: 'border-muted/50 bg-panel-2 text-soft',
  none: 'border-border/70 bg-bg/40 text-muted/70',
};

function Swatch({ light }: { light: KeyLight }) {
  return <span className={cn('h-2.5 w-4 shrink-0 rounded-[3px] border', LIGHT[light])} />;
}

export function KeyboardCard({
  label,
  lights,
  bound,
  total,
  insight,
  every = false,
}: {
  label: string;
  lights: ReadonlyMap<string, KeyLight>;
  bound: number;
  total: number;
  insight: string | null;
  /** Every category at once (import/export): no "other categories". */
  every?: boolean;
}) {
  return (
    <AnswerCard
      title={`${label} on your keyboard`}
      actions={
        <span className="text-xs text-muted">
          {bound} of {total} bound
        </span>
      }
      className="shrink-0"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(9rem,12.5rem)] gap-x-5">
        <div
          role="img"
          aria-label={`Keyboard with the keys of ${label} lit`}
          className="grid gap-y-1.5"
          style={{ gridTemplateColumns: `repeat(${15 * UNITS}, minmax(0, 1fr))` }}
        >
          {KEYBOARD.flatMap((row, r) =>
            row.map((slot, i) => {
              const span = {
                gridColumn: `span ${('gap' in slot ? slot.gap : (slot.w ?? 1)) * UNITS}`,
              };
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed layout, never reordered.
              if ('gap' in slot) return <span key={`${r}-gap-${i}`} style={span} />;
              const light = lights.get(slot.id) ?? 'none';
              return (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed layout; Shift, Ctrl, Alt twice.
                  key={`${r}-${slot.id}-${i}`}
                  style={span}
                  className={cn(
                    'mx-[2px] flex h-6 min-w-0 items-center justify-center overflow-hidden rounded-[4px] border text-[10px] leading-none',
                    (slot.w ?? 1) > 1 && 'justify-start px-1.5',
                    LIGHT[light],
                  )}
                >
                  {slot.label}
                </span>
              );
            }),
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2 text-xs text-soft">
          <ul className="flex flex-col gap-2">
            <li className="flex items-center gap-2">
              <Swatch light="picked" /> {every ? 'On its own' : label}
            </li>
            <li className="flex items-center gap-2">
              <Swatch light="pickedMod" /> {every ? 'With modifiers' : `${label}, with modifiers`}
            </li>
            {!every && (
              <li className="flex items-center gap-2 text-muted">
                <Swatch light="other" /> other categories
              </li>
            )}
          </ul>
          {insight && <Insight className="mt-auto">{insight}</Insight>}
        </div>
      </div>
    </AnswerCard>
  );
}
