// Socket Helper page: requirements + wanted colours → chromatic vs bench comparison.
import { parseItem } from '@uberexile/domain/item';
import { compareMethods, socketInfoFromItem } from '@uberexile/domain/sockets';
import { ClipboardPaste } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { readClipboard } from '@/core/input';
import { useFeatureSettings } from '@/core/settings';
import { Button, Card, cn, Segmented } from '@/shared/ui';
import { socketSettingsOwner } from '../settings';
import { type FormField, formFromInput, type RawSocketForm, validateSocketForm } from '../validate';
import { MethodTable } from './MethodTable';

const SOCKET_OPTIONS = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }));

type TextField = Exclude<keyof RawSocketForm, 'socketCount'>;

function NumberField({
  label,
  value,
  error,
  tone,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  tone?: string;
  onChange(v: string): void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className={cn('text-xs', tone ?? 'text-muted')}>{label}</span>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'w-20 rounded border bg-bg px-2 py-1 font-mono outline-none focus:border-accent',
          error ? 'border-danger' : 'border-border',
        )}
      />
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  );
}

export function SocketHelperPage() {
  const [settings, update] = useFeatureSettings(socketSettingsOwner);
  const [form, setForm] = useState<RawSocketForm>(() => formFromInput(settings.lastInput));
  // Latest form for code that runs after an await (Paste item).
  const formRef = useRef(form);
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const result = useMemo(() => validateSocketForm(form), [form]);
  const rows = useMemo(() => (result.ok ? compareMethods(result.input) : []), [result]);
  const errors: Partial<Record<FormField, string>> = result.ok ? {} : result.errors;

  const change = (next: RawSocketForm) => {
    formRef.current = next;
    setForm(next);
    const checked = validateSocketForm(next);
    if (checked.ok) update({ lastInput: checked.input });
  };
  const set = (field: TextField) => (v: string) => change({ ...form, [field]: v });

  const paste = async () => {
    let text: string | null = null;
    try {
      text = await readClipboard();
    } catch {
      setPasteNote('Could not read the clipboard.');
      return;
    }
    // Socket colours exist only in PoE1 (the feature is `games: ['poe1']`).
    const item = text ? parseItem(text, 'poe1') : null;
    const info = item ? socketInfoFromItem(item) : null;
    if (!item || !info) {
      setPasteNote(item ? 'That item has no sockets.' : 'No item text in the clipboard.');
      return;
    }
    const { str, dex, int } = info.requirements;
    change({
      ...formRef.current,
      str: String(str),
      dex: String(dex),
      int: String(int),
      socketCount: info.socketCount,
    });
    setPasteNote(`Filled from ${item.name ?? item.baseType}.`);
  };

  // Fills the page (page-fit rule): inputs side by side when wide, the method table (up to ~18
  // bench rows) takes the rest of the height and scrolls inside its card.
  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4">
      <div className="grid shrink-0 gap-4 @4xl:grid-cols-2">
        <Card
          title="Item"
          actions={
            <Button onClick={() => void paste()}>
              <ClipboardPaste className="size-4" /> Paste item
            </Button>
          }
        >
          <div className="flex flex-wrap items-end gap-4">
            <NumberField label="Str" value={form.str} error={errors.str} onChange={set('str')} />
            <NumberField label="Dex" value={form.dex} error={errors.dex} onChange={set('dex')} />
            <NumberField label="Int" value={form.int} error={errors.int} onChange={set('int')} />
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted">Sockets</span>
              <Segmented
                aria-label="Socket count"
                options={SOCKET_OPTIONS}
                value={form.socketCount}
                onChange={(n) => change({ ...form, socketCount: n })}
              />
            </div>
          </div>
          {pasteNote && <p className="mt-2 text-xs text-muted">{pasteNote}</p>}
        </Card>

        <Card title="Wanted colours (at least)">
          <div className="flex flex-wrap items-end gap-4">
            <NumberField
              label="Red"
              tone="text-socket-r"
              value={form.red}
              error={errors.red}
              onChange={set('red')}
            />
            <NumberField
              label="Green"
              tone="text-socket-g"
              value={form.green}
              error={errors.green}
              onChange={set('green')}
            />
            <NumberField
              label="Blue"
              tone="text-socket-b"
              value={form.blue}
              error={errors.blue}
              onChange={set('blue')}
            />
          </div>
          {errors.desired && <p className="mt-2 text-sm text-danger">{errors.desired}</p>}
        </Card>
      </div>

      <Card fill className="flex-1" title="Cheapest method">
        {result.ok ? (
          <MethodTable rows={rows} />
        ) : (
          <p className="text-sm text-muted">Fix the inputs above.</p>
        )}
      </Card>
    </div>
  );
}
