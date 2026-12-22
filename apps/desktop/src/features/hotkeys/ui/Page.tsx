// Binding editor: the categories on the left (one per tool, the chat commands, import/export) with
// a search over actions and keys; on the right the picked category's keys lit on a keyboard, and
// its bindings below. Rebinding applies immediately (startHotkeys re-registers on a change).
import { useCallback, useState } from 'react';
import { formatAccelerator, resolveHotkeys, useHotkeyCatalog } from '@/core/hotkeys';
import { useSettings } from '@/core/settings';
import { Card, EmptyState, RailLayout } from '@/shared/ui';
import { activeHotkeyCategory, type HotkeyCategory, hotkeyCategories } from '../categories';
import { type BoundKey, freeFunctionKeys, keyLights } from '../keyboard';
import { BindingRow, Table } from './BindingRow';
import { CategoryRail } from './CategoryRail';
import { CommandsEditor, type Recorder } from './CommandsEditor';
import { KeyboardCard } from './KeyboardCard';
import { TransferCard } from './TransferCard';

const GROUP_COLUMNS = 'grid-cols-[minmax(0,1fr)_auto_auto]';

export function HotkeysPage() {
  const actions = useHotkeyCatalog((s) => s.actions);
  const groups = useHotkeyCatalog((s) => s.groups);
  const user = useSettings((s) => s.settings.hotkeys);
  const update = useSettings((s) => s.update);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [requested, setRequested] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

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

  const titles = Object.fromEntries(actions.map((a) => [a.id, a.title]));
  const { bindings, conflicts } = resolveHotkeys(actions, user);
  const keyOf = new Map(bindings.map((b) => [b.action.id, formatAccelerator(b.accelerator)]));
  const bound: BoundKey[] = bindings.map((b) => ({ actionId: b.action.id, key: b.key }));
  const q = query.trim().toLowerCase();
  const matches = (text: string) => q === '' || text.toLowerCase().includes(q);
  const matchesAction = (id: string) => matches(`${titles[id] ?? id} ${keyOf.get(id) ?? ''}`);

  const all = hotkeyCategories(groups, actions);
  const shown = all.filter((c) => matches(c.label) || c.actionIds.some(matchesAction));
  const active = activeHotkeyCategory(all, requested);
  const mine = (id: string) => active.actionIds.includes(id);
  const keysOf = (c: HotkeyCategory) =>
    c.actionIds.flatMap((id) => {
      const key = keyOf.get(id);
      return key ? [key] : [];
    });
  const open = (id: string) => {
    // A recording row that leaves the screen must not keep listening.
    setRecordingId(null);
    setError(null);
    setRequested(id);
  };

  const clash = conflicts.find((c) => c.actionIds.some(mine));
  const free = freeFunctionKeys(bound);
  const insight = clash
    ? `${keyOf.get(clash.winner) ?? clash.key} is set for ${clash.actionIds
        .map((id) => titles[id] ?? id)
        .join(' and ')}; ${titles[clash.winner] ?? clash.winner} gets it.`
    : free
      ? `${free} ${/ and |, | to /.test(free) ? 'are' : 'is'} still free.`
      : null;
  const label = active.kind === 'transfer' ? 'Every key' : active.label;
  const rec: Recorder = { actions, user, titles, onSave: save, recordingId, setRecordingId };

  return (
    <RailLayout
      rail={
        <CategoryRail
          categories={shown}
          active={active.id}
          keysOf={keysOf}
          query={query}
          onQuery={(q) => {
            // A recording row the search hides must not come back still recording.
            setRecordingId(null);
            setQuery(q);
          }}
          onPick={open}
        />
      }
    >
      <KeyboardCard
        label={label}
        lights={keyLights(bound, mine)}
        bound={keysOf(active).length}
        total={active.actionIds.length}
        insight={insight}
        every={active.kind === 'transfer'}
      />
      {error && <p className="shrink-0 text-sm text-danger">{error}</p>}
      <div key={active.id} className="flex min-h-0 flex-1 flex-col">
        {active.kind === 'group' && (
          <Card fill className="flex-1" title={active.label}>
            <Table columns={GROUP_COLUMNS} titles={['Action', 'Key', '']}>
              {actions
                .filter((a) => mine(a.id) && matchesAction(a.id))
                .map((a) => (
                  <BindingRow
                    key={a.id}
                    {...rec}
                    action={a}
                    recording={recordingId === a.id}
                    onRecording={(on) => setRecordingId(on ? a.id : null)}
                  />
                ))}
            </Table>
          </Card>
        )}
        {active.kind === 'commands' && <CommandsEditor rec={rec} matches={matches} />}
        {active.kind === 'transfer' && <TransferCard />}
      </div>
    </RailLayout>
  );
}
