// User-defined chat commands. Each becomes a bindable action in the list above.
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

export function CommandsEditor() {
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

  return (
    <Card fill className="flex-1" title="Custom chat commands">
      <p className="mb-3 text-xs text-muted">
        One key sends exactly one command, e.g. <code>/hideout</code> or <code>@Name thanks</code>,
        or one message to a channel:{' '}
        {CHAT_CHANNELS.map((ch, i) => (
          <span key={ch.prefix}>
            {i > 0 && ', '}
            <code>{ch.prefix}</code> {ch.name}
          </span>
        ))}{' '}
        (e.g. <code>&amp;gg</code>). Chaining several commands (with <code>;</code> or a second{' '}
        <code>/</code>) is not allowed. Bind a key to it in the Hotkeys list above.
      </p>
      <ul className="flex flex-col gap-2">
        {commands.map((c) => {
          const problem = customCommandProblem(c.command);
          return (
            <li key={c.id} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40">
                  <Input
                    aria-label="Label"
                    placeholder="Label"
                    maxLength={40}
                    value={c.label}
                    onChange={(e) => edit(c.id, { label: e.target.value })}
                  />
                </div>
                <Input
                  aria-label="Command"
                  className={cn('min-w-56 flex-1 font-mono', problem && 'border-danger')}
                  placeholder="/hideout"
                  maxLength={400}
                  value={c.command}
                  onChange={(e) => edit(c.id, { command: e.target.value })}
                />
                <Button variant="danger" aria-label="Delete command" onClick={() => remove(c.id)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {problem && <p className="text-xs text-danger">{problem} (no hotkey until fixed)</p>}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button disabled={full} onClick={() => add('', '/')}>
          <Plus className="size-4" /> Add command
        </Button>
        <span className="text-xs text-muted">Presets:</span>
        {CUSTOM_COMMAND_PRESETS.map((p) => (
          <Button
            key={p.command}
            disabled={full || commands.some((c) => c.command.trim() === p.command)}
            onClick={() => add(p.label, p.command)}
          >
            {p.command}
          </Button>
        ))}
      </div>
    </Card>
  );
}
