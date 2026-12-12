import type { GameId } from '@uberexile/domain';
import { HAS_LINKED_SOCKETS } from '@uberexile/domain/regex';
import type { ReactNode } from 'react';
import { Button, Input, Segmented } from '@/shared/ui';
import { clampInt, toggleChip } from '../selection';
import type { VendorState } from '../settings';
import { LinkIcon, SocketPicker } from './SocketPicker';

const SPEED_CHIPS = [10, 15, 20, 25, 30, 35] as const;
const GEM_CHIPS = [1, 2, 3] as const;
const LEVEL_FIELD: Record<GameId, { title: string; hint: string }> = {
  poe1: { title: 'Gem levels', hint: '+N to Level of … Gems, at least' },
  poe2: { title: 'Skill levels', hint: '+N to Level of … Skills, at least' },
};

function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        {title} {hint && <span className="font-normal text-muted">· {hint}</span>}
      </h3>
      {children}
    </section>
  );
}

function Chips({
  values,
  value,
  format,
  onChange,
  custom,
}: {
  values: readonly number[];
  value: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  custom?: { max: number; label: string };
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {values.map((v) => (
        <Button
          key={v}
          variant={value === v ? 'primary' : 'ghost'}
          aria-pressed={value === v}
          className="px-2.5 py-1"
          onClick={() => onChange(toggleChip(value, v))}
        >
          {format(v)}
        </Button>
      ))}
      {custom && (
        <Input
          width="w-20"
          type="number"
          min={0}
          max={custom.max}
          aria-label={custom.label}
          placeholder="other"
          value={value || ''}
          onChange={(e) => onChange(clampInt(e.target.value, 0, custom.max))}
        />
      )}
    </div>
  );
}

export function VendorTab({
  game,
  state,
  onChange,
}: {
  game: GameId;
  state: VendorState;
  onChange: (next: VendorState) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-muted">
        Items matching any of these light up (OR). Click again to turn one off.
      </p>
      {HAS_LINKED_SOCKETS[game] && (
        <>
          <Field title="Linked sockets" hint="any colour, at least">
            <Segmented
              aria-label="Linked sockets"
              value={state.links}
              onChange={(links) => onChange({ ...state, links })}
              options={[
                { value: 0, label: 'Off' },
                ...[3, 4, 5, 6].map((n) => ({
                  value: n,
                  label: (
                    <>
                      <LinkIcon n={n} /> {n}L
                    </>
                  ),
                })),
              ]}
            />
          </Field>
          <Field title="Linked colours" hint="these colours linked together, any order">
            <SocketPicker
              colours={state.colours}
              onChange={(colours) => onChange({ ...state, colours })}
            />
          </Field>
        </>
      )}
      <Field title="Movement speed" hint="boots, at least">
        <Chips
          values={SPEED_CHIPS}
          value={state.movementSpeed}
          format={(v) => `${v}%`}
          onChange={(movementSpeed) => onChange({ ...state, movementSpeed })}
          custom={{ max: 99, label: 'Custom minimum movement speed' }}
        />
      </Field>
      <Field title={LEVEL_FIELD[game].title} hint={LEVEL_FIELD[game].hint}>
        <Chips
          values={GEM_CHIPS}
          value={state.gemLevel}
          format={(v) => `+${v}`}
          onChange={(gemLevel) => onChange({ ...state, gemLevel })}
        />
      </Field>
    </div>
  );
}
