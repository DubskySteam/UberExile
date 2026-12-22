// The rail: saved searches with their length and what they hold. A click loads one into its tab;
// copy, rename and delete show on hover or focus. "+ Save this search" names the current one.
import type { GameId } from '@uberexile/domain';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button, cn, Input, ListItem, ListRail } from '@/shared/ui';
import { presetQuery } from '../query';
import { presetSummary } from '../saved';
import type { Preset } from '../settings';
import { useCopy } from './use-copy';

const ROW_ICON = 'rounded p-1 text-muted hover:bg-panel hover:text-text';

function NameForm({
  initial,
  label,
  submit,
  onSubmit,
  onCancel,
}: {
  initial: string;
  label: string;
  submit?: ReactNode;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <form
      className="flex w-full gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(name.trim());
      }}
    >
      <Input
        autoFocus
        className="flex-1"
        aria-label={label}
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
        onBlur={(e) => {
          // Leaving for the Save button submits; leaving elsewhere cancels.
          if (!e.currentTarget.form?.contains(e.relatedTarget as Node | null)) onCancel();
        }}
      />
      {submit}
    </form>
  );
}

export function SavedSearches({
  presets,
  game,
  current,
  canSave,
  onSave,
  onLoad,
  onRename,
  onDelete,
  className,
}: {
  presets: readonly Preset[];
  game: GameId;
  /** The saved search the page shows, if it is one. */
  current: Preset | undefined;
  canSave: boolean;
  onSave: (name: string) => void;
  onLoad: (p: Preset) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  className?: string;
}) {
  const [naming, setNaming] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const { copy, error } = useCopy();
  return (
    <ListRail
      aria-label="Saved searches"
      title="Saved searches"
      actions={<span className="text-xs text-muted">characters</span>}
      className={className}
      footer={
        <>
          {error && <p className="w-full text-xs text-danger">Copy failed: {error}</p>}
          {naming ? (
            <NameForm
              initial=""
              label="Name for this search"
              submit={
                <Button type="submit" variant="primary">
                  Save
                </Button>
              }
              onSubmit={(name) => {
                onSave(name || 'Saved search');
                setNaming(false);
              }}
              onCancel={() => setNaming(false)}
            />
          ) : (
            <button
              type="button"
              disabled={!canSave || current !== undefined}
              title={current ? `Saved as “${current.name}”` : undefined}
              onClick={() => setNaming(true)}
              className="h-[34px] w-full rounded-[7px] border border-dashed border-border text-[13px] text-soft hover:border-accent/45 hover:text-text disabled:opacity-40 disabled:hover:border-border disabled:hover:text-soft"
            >
              + Save this search
            </button>
          )}
        </>
      }
    >
      {presets.length === 0 && (
        <p className="px-1 py-2 text-xs text-muted">No saved searches yet.</p>
      )}
      {presets.map((p) =>
        editing === p.id ? (
          <div key={p.id} className="shrink-0 px-1 py-1.5">
            <NameForm
              initial={p.name}
              label={`Rename ${p.name}`}
              onSubmit={(name) => {
                if (name) onRename(p.id, name);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : (
          <ListItem
            key={p.id}
            className="group"
            picked={current?.id === p.id}
            onPick={() => onLoad(p)}
            title="Load into its tab"
            label={p.name}
            detail={presetSummary(p)}
            trailing={
              <>
                <span className="group-focus-within:hidden group-hover:hidden">
                  {presetQuery(p, game).length}
                </span>
                <span
                  className={cn(
                    'hidden items-center gap-0.5 group-focus-within:flex group-hover:flex',
                  )}
                >
                  <button
                    type="button"
                    className={ROW_ICON}
                    title="Copy"
                    aria-label={`Copy ${p.name}`}
                    onClick={() => copy(presetQuery(p, game).query)}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className={ROW_ICON}
                    title="Rename"
                    aria-label={`Rename ${p.name}`}
                    onClick={() => setEditing(p.id)}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className={cn(ROW_ICON, 'hover:text-danger')}
                    title="Delete"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => onDelete(p.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </>
            }
          />
        ),
      )}
    </ListRail>
  );
}
