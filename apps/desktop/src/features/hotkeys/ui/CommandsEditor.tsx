// The chat commands as a table: label, command, key. Each valid one is a hotkey action; a key sends
// exactly one command (ToS: one server action per keypress).
import {
  CHAT_CHANNELS,
  CUSTOM_COMMAND_PRESETS,
  customCommandProblem,
} from '@uberexile/domain/chat';
import { Plus, Trash2 } from 'lucide-react';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Button, Card, cn, Input } from '@/shared/ui';
import { commandActionId, newCommandId } from '../commands';
import { type CustomCommand, hotkeysSettingsOwner, MAX_CUSTOM_COMMANDS } from '../settings';
import { BindingCells, type BindingRowProps, IconButton, ROW, Table } from './BindingRow';

const COLUMNS = 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_auto_auto]';
/** An input that reads as table text until it is hovered or focused. */
const QUIET = 'border-transparent bg-transparent px-1.5 hover:border-border focus:border-accent';

export type Recorder = Omit<BindingRowProps, 'action' | 'recording' | 'onRecording' | 'end'> & {
  recordingId: string | null;
  setRecordingId(id: string | null): void;
};

export function CommandsEditor({
  rec,
  matches,
}: {
  rec: Recorder;
  matches(text: string): boolean;
}) {
  const [settings, update] = useFeatureSettings(hotkeysSettingsOwner);
  const { commands } = settings;
  const full = commands.length >= MAX_CUSTOM_COMMANDS;

  const add = (label: string, command: string) =>
    update({ commands: [...commands, { id: newCommandId(commands), label, command }] });
  const edit = (id: string, patch: Partial<CustomCommand>) =>
    update({ commands: commands.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const remove = (id: string) => {
    update({ commands: commands.filter((c) => c.id !== id) });
    // Drop its key binding too, so the key is free again.
    const { hotkeys } = useSettings.getState().settings;
    const actionId = commandActionId(id);
    if (Object.hasOwn(hotkeys, actionId)) {
      const { [actionId]: _gone, ...left } = hotkeys;
      void useSettings.getState().update({ hotkeys: left });
    }
  };
  // A row just added holds only "/": no error before anything is typed, and a search keeps it.
  const isBlank = (c: CustomCommand) => c.command.trim() === '/' || c.command.trim() === '';
  const shown = commands.filter((c) => isBlank(c) || matches(`${c.label} ${c.command}`));

  return (
    <Card
      fill
      title="Chat commands"
      className="min-h-0 flex-1"
      actions={
        <Button
          variant="primary"
          className="h-7 px-3 text-xs"
          disabled={full}
          onClick={() => add('', '/')}
        >
          <Plus size={14} /> Add a chat command
        </Button>
      }
    >
      <Table columns={COLUMNS} titles={['Action', 'Command', 'Key', '']}>
        {shown.map((c) => {
          const problem = customCommandProblem(c.command);
          const blank = isBlank(c);
          const action = rec.actions.find((a) => a.id === commandActionId(c.id));
          const del = (
            <IconButton
              label={`Delete ${c.label || c.command}`}
              title="Delete the command"
              onClick={() => remove(c.id)}
            >
              <Trash2 size={14} />
            </IconButton>
          );
          return (
            <li key={c.id} className={cn(ROW, 'py-1')}>
              <Input
                size="sm"
                aria-label="Label"
                placeholder="Label"
                maxLength={40}
                className={QUIET}
                value={c.label}
                onChange={(e) => edit(c.id, { label: e.target.value })}
              />
              <Input
                size="sm"
                aria-label="Command"
                invalid={problem !== null && !blank}
                placeholder="/hideout"
                maxLength={400}
                className={cn(
                  problem === null || blank ? QUIET : 'px-1.5',
                  'font-mono text-accent',
                )}
                value={c.command}
                onChange={(e) => edit(c.id, { command: e.target.value })}
              />
              {action && problem === null ? (
                <BindingCells
                  {...rec}
                  action={action}
                  recording={rec.recordingId === action.id}
                  onRecording={(on) => rec.setRecordingId(on ? action.id : null)}
                  end={del}
                />
              ) : (
                <>
                  <span className="text-xs text-muted">–</span>
                  <span className="flex justify-end">{del}</span>
                  {problem && !blank && (
                    <p className="col-span-full text-xs text-danger">
                      {problem} (no key until fixed)
                    </p>
                  )}
                </>
              )}
            </li>
          );
        })}
      </Table>
      <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>Presets:</span>
          {CUSTOM_COMMAND_PRESETS.map((p) => (
            <Button
              key={p.command}
              className="h-7 px-2 font-mono text-xs"
              disabled={full || commands.some((c) => c.command.trim() === p.command)}
              onClick={() => add(p.label, p.command)}
            >
              {p.command}
            </Button>
          ))}
        </div>
        <p>
          A key sends one command, or one message to a channel:{' '}
          {CHAT_CHANNELS.map((ch, i) => (
            <span key={ch.prefix}>
              {i > 0 && ', '}
              <code>{ch.prefix}</code> {ch.name}
            </span>
          ))}
          .
        </p>
      </div>
    </Card>
  );
}
