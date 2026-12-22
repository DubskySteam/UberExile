// "The item": the sockets drawn, the socket count and the wanted colours as steppers, then the
// item's Str, Dex and Int requirements.
import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { Button, Card, cn, Input } from '@/shared/ui';
import type { FormField, RawSocketForm } from '../validate';
import { usePastePage } from './paste';
import { SocketDrawing } from './SocketDrawing';

type TextField = Exclude<keyof RawSocketForm, 'socketCount'>;

const count = (v: string) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
};

const STEP = 'size-[26px] justify-center p-0';

function Stepper({
  label,
  dot,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  dot?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <span className="flex items-center gap-1.5 text-sm">
      {dot ? (
        <i className={cn('size-3.5 shrink-0 rounded-full', dot)} aria-hidden="true" />
      ) : (
        <span className="w-14 text-xs text-muted">{label}</span>
      )}
      <Button
        className={STEP}
        aria-label={`Fewer ${label.toLowerCase()}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={12} className="shrink-0" aria-hidden="true" />
      </Button>
      <output className="w-4 text-center font-mono font-semibold" aria-label={label}>
        {value}
      </output>
      <Button
        className={STEP}
        aria-label={`More ${label.toLowerCase()}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={12} className="shrink-0" aria-hidden="true" />
      </Button>
    </span>
  );
}

function Requirement({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs text-muted">
        {label}
      </label>
      <Input
        id={id}
        width="w-full"
        invalid={!!error}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="font-mono"
      />
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}

export function ItemPanel({
  form,
  errors,
  onChange,
}: {
  form: RawSocketForm;
  errors: Partial<Record<FormField, string>>;
  onChange: (next: RawSocketForm) => void;
}) {
  const note = usePastePage((s) => s.note);
  const desired = { red: count(form.red), green: count(form.green), blue: count(form.blue) };
  const wanted = desired.red + desired.green + desired.blue;
  // A colour can only take a socket nobody else wants.
  const free = Math.max(0, form.socketCount - wanted);
  const set = (field: TextField) => (v: string) => onChange({ ...form, [field]: v });
  const colour = (field: 'red' | 'green' | 'blue') => (n: number) =>
    onChange({ ...form, [field]: String(n) });
  return (
    <Card
      aria-label="The item"
      title="The item"
      actions={
        <span className={cn('text-xs', wanted > form.socketCount ? 'text-danger' : 'text-muted')}>
          {wanted} of {form.socketCount} sockets
        </span>
      }
      className="shrink-0"
    >
      <div className="flex items-start gap-4">
        <SocketDrawing
          socketCount={form.socketCount}
          desired={wanted > form.socketCount ? { red: 0, green: 0, blue: 0 } : desired}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
          <Stepper
            label="Sockets"
            value={form.socketCount}
            min={1}
            max={6}
            onChange={(socketCount) => onChange({ ...form, socketCount })}
          />
          <span className="mt-1 text-xs text-muted">Wanted, at least</span>
          <Stepper
            label="Red"
            dot="bg-socket-r"
            value={desired.red}
            min={0}
            max={desired.red + free}
            onChange={colour('red')}
          />
          <Stepper
            label="Green"
            dot="bg-socket-g"
            value={desired.green}
            min={0}
            max={desired.green + free}
            onChange={colour('green')}
          />
          <Stepper
            label="Blue"
            dot="bg-socket-b"
            value={desired.blue}
            min={0}
            max={desired.blue + free}
            onChange={colour('blue')}
          />
        </div>
      </div>
      {errors.desired && <p className="mt-2 text-xs text-danger">{errors.desired}</p>}
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <Requirement label="Str" value={form.str} error={errors.str} onChange={set('str')} />
        <Requirement label="Dex" value={form.dex} error={errors.dex} onChange={set('dex')} />
        <Requirement label="Int" value={form.int} error={errors.int} onChange={set('int')} />
      </div>
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </Card>
  );
}
