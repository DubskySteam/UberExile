// A binding in the editor's tables: shows the key, records a new one, previews conflicts.
import { RotateCcw, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  type BindingChange,
  formatAccelerator,
  type HotkeyAction,
  previewBinding,
  recordKey,
  type UserBindings,
} from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { Button, cn } from '@/shared/ui';
import { movementKey } from '../movement';

export interface BindingRowProps {
  action: HotkeyAction;
  actions: readonly HotkeyAction[];
  user: UserBindings;
  titles: Record<string, string>;
  /** Only one row records at a time. */
  recording: boolean;
  onRecording(on: boolean): void;
  /** Resolves true once saved. */
  onSave(user: Record<string, string | null>): Promise<boolean>;
  /** After the buttons (e.g. delete). */
  end?: ReactNode;
}

const keyLabel = (acc: string | null) => (acc ? formatAccelerator(acc) : 'Unbound');

/**
 * The key and its buttons as two cells of the caller's grid row, with any notes on their own
 * full-width lines under it. The row around it stays mounted, so inputs in it keep their focus.
 */
export function BindingCells({
  action,
  actions,
  user,
  titles,
  recording,
  onRecording,
  onSave,
  end,
}: BindingRowProps) {
  const game = useSettings((s) => s.settings.game);
  const [draft, setDraft] = useState<BindingChange | undefined>(undefined);
  const [hint, setHint] = useState<string | null>(null);
  // A ref, so the keydown listener isn't re-added on every parent render.
  const onRecordingRef = useRef(onRecording);
  onRecordingRef.current = onRecording;

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      const r = recordKey({
        code: e.code,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
        altGraph: e.getModifierState('AltGraph'),
      });
      if (r.kind === 'pending') setHint(r.modifiers);
      else if (r.kind === 'cancel') {
        setHint(null);
        onRecordingRef.current(false);
      } else if (r.kind === 'rejected') setHint(r.reason);
      else {
        setHint(null);
        setDraft(r.accelerator);
        onRecordingRef.current(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [recording]);

  const custom = Object.hasOwn(user, action.id);
  const current = previewBinding(
    actions,
    user,
    action.id,
    custom ? (user[action.id] ?? null) : 'default',
  );
  const preview = draft === undefined ? null : previewBinding(actions, user, action.id, draft);
  const conflictWith = (preview ?? current).conflicts
    .flatMap((c) => c.actionIds)
    .filter((id) => id !== action.id)
    .map((id) => titles[id] ?? id);
  const movement = movementKey((preview ?? current).effective, game);

  const save = async () => {
    if (!preview?.canSave) return;
    // Keep the draft when saving fails, so the edit isn't lost.
    if (await onSave(preview.user)) setDraft(undefined);
  };

  return (
    <>
      <span>
        <kbd
          className={cn(
            'inline-block rounded border bg-panel-2 px-1.5 py-0.5 font-mono text-xs whitespace-nowrap',
            recording ? 'border-accent text-accent' : 'border-border text-text',
            preview && !preview.canSave && 'border-danger text-danger',
          )}
        >
          {recording
            ? hint?.endsWith('…')
              ? hint
              : 'Press keys…'
            : keyLabel(preview ? preview.effective : current.effective)}
        </kbd>
      </span>
      <span className="flex items-center justify-end gap-1">
        {preview ? (
          <>
            <Button
              variant="primary"
              className="h-7 px-3 text-xs"
              disabled={!preview.canSave}
              onClick={save}
            >
              Save
            </Button>
            <Button className="h-7 px-3 text-xs" onClick={() => setDraft(undefined)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <IconButton
              label={`Clear ${action.title}`}
              title="Clear the key"
              disabled={current.effective === null}
              onClick={() => setDraft(null)}
            >
              <X size={14} />
            </IconButton>
            <IconButton
              label={`Reset ${action.title}`}
              title={`Back to the default: ${keyLabel(action.defaultBinding ?? null)}`}
              disabled={!custom}
              onClick={() => setDraft('default')}
            >
              <RotateCcw size={14} />
            </IconButton>
            {end}
            <Button className="h-7 px-3 text-xs" onClick={() => onRecording(!recording)}>
              {recording ? 'Stop' : 'Record'}
            </Button>
          </>
        )}
      </span>
      {recording && hint && !hint.endsWith('…') && (
        <p className={cn(NOTE, 'text-danger')}>{hint}</p>
      )}
      {recording && <p className={cn(NOTE, 'text-muted')}>Esc cancels.</p>}
      {conflictWith.length > 0 && (
        <p className={cn(NOTE, 'text-danger')}>
          Also bound to {conflictWith.join(', ')}.
          {preview ? ' Pick another key to save.' : ' Only one of them works.'}
        </p>
      )}
      {movement && (
        <p className={cn(NOTE, 'text-accent')}>
          Path of Exile 2 still sees the {movement} key: with WASD movement, this hotkey also takes
          a step. Pick another key to avoid that.
        </p>
      )}
      {preview?.invalid && (
        <p className={cn(NOTE, 'text-danger')}>That key combination is not valid.</p>
      )}
    </>
  );
}

/** Notes under a row span the whole row. */
const NOTE = 'col-span-full text-xs';

/**
 * A row of a `Table`: it takes the table's columns (subgrid), so every row and the header line up
 * while auto columns still fit the widest key. Its icon buttons show on hover or focus.
 */
export const ROW =
  'group col-span-full grid grid-cols-subgrid items-center gap-y-1 border-b border-border/60 py-1.5 last:border-b-0';

/** One action of a tool: its title, key and buttons. */
export function BindingRow(props: BindingRowProps) {
  return (
    <li className={ROW}>
      <span className="min-w-0 truncate text-[13.5px]">{props.action.title}</span>
      <BindingCells {...props} />
    </li>
  );
}

/** Column titles over a list of `ROW` items, all on one grid. */
export function Table({
  columns,
  titles,
  children,
}: {
  columns: string;
  titles: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className={cn('grid gap-x-3', columns)}>
      <div className="col-span-full grid grid-cols-subgrid border-b border-border pb-1.5 text-[11px] tracking-[0.1em] text-muted uppercase">
        {titles.map((t, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns, never reordered.
          <span key={i}>{t}</span>
        ))}
      </div>
      <ul className="col-span-full grid grid-cols-subgrid">{children}</ul>
    </div>
  );
}

/** A small square button with only an icon, shown on row hover or focus; `label` names it. */
export function IconButton({
  label,
  title,
  disabled,
  onClick,
  children,
}: {
  label: string;
  title: string;
  disabled?: boolean;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border text-muted opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-panel-2 hover:text-text disabled:border-border/40 disabled:text-muted/40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
