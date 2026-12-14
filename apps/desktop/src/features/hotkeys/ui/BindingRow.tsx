// One action row of the binding editor: shows the binding, records a new one, previews conflicts.
import { useEffect, useRef, useState } from 'react';
import {
  type BindingChange,
  formatAccelerator,
  type HotkeyAction,
  previewBinding,
  recordKey,
  type UserBindings,
} from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { Badge, Button, cn } from '@/shared/ui';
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
}

const keyLabel = (acc: string | null) => (acc ? formatAccelerator(acc) : 'Unbound');

export function BindingRow({
  action,
  actions,
  user,
  titles,
  recording,
  onRecording,
  onSave,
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
    <li className="flex flex-col gap-1 border-b border-border py-2 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-48 flex-1 text-sm">{action.title}</span>
        <kbd
          className={cn(
            'min-w-28 rounded border px-2 py-0.5 text-center font-mono text-xs',
            recording ? 'border-accent text-accent' : 'border-border',
            preview && !preview.canSave && 'border-danger text-danger',
          )}
        >
          {recording
            ? hint?.endsWith('…')
              ? hint
              : 'Press keys…'
            : keyLabel(preview ? preview.effective : current.effective)}
        </kbd>
        {custom && !preview && <Badge tone="accent">custom</Badge>}
        {preview ? (
          <>
            <Button variant="primary" disabled={!preview.canSave} onClick={save}>
              Save
            </Button>
            <Button onClick={() => setDraft(undefined)}>Cancel</Button>
          </>
        ) : (
          <>
            <Button onClick={() => onRecording(!recording)}>{recording ? 'Stop' : 'Record'}</Button>
            <Button disabled={current.effective === null} onClick={() => setDraft(null)}>
              Clear
            </Button>
            <Button
              disabled={!custom}
              onClick={() => setDraft('default')}
              title={`Default: ${keyLabel(action.defaultBinding ?? null)}`}
            >
              Reset
            </Button>
          </>
        )}
      </div>
      {recording && hint && !hint.endsWith('…') && <p className="text-xs text-danger">{hint}</p>}
      {recording && <p className="text-xs text-muted">Esc cancels.</p>}
      {conflictWith.length > 0 && (
        <p className="text-xs text-danger">
          Also bound to {conflictWith.join(', ')}.
          {preview ? ' Pick another key to save.' : ' Only one of them works.'}
        </p>
      )}
      {movement && (
        <p className="text-xs text-accent">
          Path of Exile 2 still sees the {movement} key: with WASD movement, this hotkey also takes
          a step. Pick another key to avoid that.
        </p>
      )}
      {preview?.invalid && (
        <p className="text-xs text-danger">That key combination is not valid.</p>
      )}
    </li>
  );
}
