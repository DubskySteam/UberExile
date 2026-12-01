// Binding editor: category list on the left (one per action group, then custom chat commands and
// import/export); the chosen one fills the rest and scrolls inside, so the page never scrolls.
// Rebinding applies immediately (startHotkeys re-registers when settings.hotkeys changes).
import { ArrowDownUp, Keyboard, MessageSquare } from 'lucide-react';
import { useCallback, useState } from 'react';
import { actionGroup, useHotkeyCatalog } from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { Badge, Card, EmptyState, NavItem } from '@/shared/ui';
import { activeHotkeyCategory, type HotkeyCategory, hotkeyCategories } from '../categories';
import { BindingRow } from './BindingRow';
import { CommandsEditor } from './CommandsEditor';
import { TransferCard } from './TransferCard';

const ICON: Record<HotkeyCategory['kind'], typeof Keyboard> = {
  group: Keyboard,
  commands: MessageSquare,
  transfer: ArrowDownUp,
};

export function HotkeysPage() {
  const actions = useHotkeyCatalog((s) => s.actions);
  const groups = useHotkeyCatalog((s) => s.groups);
  const user = useSettings((s) => s.settings.hotkeys);
  const update = useSettings((s) => s.update);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [requested, setRequested] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const titles = Object.fromEntries(actions.map((a) => [a.id, a.title]));
  const save = useCallback(
    (next: Record<string, string | null>) => {
      setError(null);
      return update({ hotkeys: next }).then(
        () => true,
        (e: unknown) => {
          console.error('hotkeys: saving failed', e);
          setError('Saving failed. Try again.');
          return false;
        },
      );
    },
    [update],
  );

  if (actions.length === 0) {
    return (
      <EmptyState title="No hotkey actions">Features register their actions at startup.</EmptyState>
    );
  }

  const categories = hotkeyCategories(groups, actions);
  const active = activeHotkeyCategory(categories, requested);
  const open = (id: string) => {
    // A recording row that leaves the screen must not keep listening.
    setRecordingId(null);
    setError(null);
    setRequested(id);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <p className="shrink-0 text-sm text-muted">
        Hotkeys work only while the game (or the overlay) is in front. Each press runs one action.
      </p>
      {error && <p className="shrink-0 text-sm text-danger">{error}</p>}
      <div className="flex min-h-0 flex-1 gap-6">
        <nav
          aria-label="Hotkey categories"
          className="flex w-52 shrink-0 flex-col gap-1 overflow-y-auto"
        >
          {categories.map((c) => {
            const Icon = ICON[c.kind];
            return (
              <NavItem
                key={c.id}
                active={c.id === active.id}
                onClick={() => open(c.id)}
                icon={<Icon size={16} />}
                label={c.label}
                badge={c.kind === 'group' ? <Badge>{c.count}</Badge> : undefined}
              />
            );
          })}
        </nav>
        <div key={active.id} className="flex min-h-0 min-w-0 flex-1 flex-col">
          {active.kind === 'group' && (
            <Card fill className="flex-1" title={active.label}>
              <ul>
                {actions
                  .filter((a) => actionGroup(a.id) === active.id)
                  .map((a) => (
                    <BindingRow
                      key={a.id}
                      action={a}
                      actions={actions}
                      user={user}
                      titles={titles}
                      recording={recordingId === a.id}
                      onRecording={(on) => setRecordingId(on ? a.id : null)}
                      onSave={save}
                    />
                  ))}
              </ul>
            </Card>
          )}
          {active.kind === 'commands' && <CommandsEditor />}
          {active.kind === 'transfer' && <TransferCard />}
        </div>
      </div>
    </div>
  );
}
