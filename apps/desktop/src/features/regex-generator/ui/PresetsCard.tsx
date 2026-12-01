import type { GameId } from '@uberexile/domain';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, Input } from '@/shared/ui';
import { presetQuery, tabLabel } from '../query';
import type { Preset } from '../settings';
import { useCopy } from './ResultBox';

export function PresetsCard({
  presets,
  game,
  canSave,
  onSave,
  onLoad,
  onRename,
  onDelete,
}: {
  presets: readonly Preset[];
  game: GameId;
  canSave: boolean;
  onSave: (name: string) => void;
  onLoad: (p: Preset) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const { copy, error } = useCopy();
  const save = () => {
    onSave(name.trim() || 'Preset');
    setName('');
  };

  return (
    <Card title="Presets" className="flex min-h-0 flex-1 flex-col">
      <form
        className="mb-3 flex shrink-0 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Input
          className="flex-1"
          placeholder="Name for the current tab"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={!canSave}>
          Save
        </Button>
      </form>
      {error && <p className="mb-2 text-xs text-danger">Copy failed: {error}</p>}
      {presets.length === 0 ? (
        <p className="text-center text-xs text-muted">
          No presets yet. Build a search, name it and save it here.
        </p>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto text-sm">
          {presets.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2 rounded px-1 transition-colors hover:bg-panel-2 motion-safe:animate-fade-in"
            >
              {editing?.id === p.id ? (
                <form
                  className="flex-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onRename(p.id, editing.name);
                    setEditing(null);
                  }}
                >
                  <Input
                    autoFocus
                    value={editing.name}
                    onChange={(e) => setEditing({ id: p.id, name: e.target.value })}
                    onBlur={() => setEditing(null)}
                  />
                </form>
              ) : (
                <button
                  type="button"
                  className="flex-1 truncate py-1 text-left"
                  title="Load into its tab"
                  onClick={() => onLoad(p)}
                >
                  {p.name} <span className="text-xs text-muted">{tabLabel(p.tab)}</span>
                </button>
              )}
              <Button title="Copy" onClick={() => copy(presetQuery(p, game).query)}>
                <Copy size={14} />
              </Button>
              <Button title="Rename" onClick={() => setEditing({ id: p.id, name: p.name })}>
                <Pencil size={14} />
              </Button>
              <Button title="Delete" variant="danger" onClick={() => onDelete(p.id)}>
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
