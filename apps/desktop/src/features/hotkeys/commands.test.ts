import { describe, expect, it, vi } from 'vitest';
import { commandActionId, commandActions, newCommandId } from './commands';

describe('custom command actions', () => {
  it('one action per valid command; one press sends exactly that one command', async () => {
    const send = vi.fn(async () => {});
    const actions = commandActions(
      [
        { id: 'a1', label: 'Hideout', command: ' /hideout ' },
        { id: 'b2', label: '', command: '@Some_Friend thanks' },
      ],
      send,
    );
    expect(actions.map((a) => [a.id, a.title, a.sendsGameInput])).toEqual([
      ['cmd.a1', 'Chat: Hideout (/hideout)', true],
      ['cmd.b2', 'Chat: @Some_Friend thanks', true],
    ]);
    await actions[0]?.run();
    expect(send).toHaveBeenCalledExactlyOnceWith('/hideout');
  });

  it('invalid (e.g. chained) commands get no action', () => {
    const actions = commandActions(
      [
        { id: 'x', label: 'Two', command: '/hideout; /exit' },
        { id: 'y', label: 'Lines', command: '/hideout\n/exit' },
        { id: 'z', label: 'Empty', command: '/' },
      ],
      vi.fn(),
    );
    expect(actions).toEqual([]);
  });

  it('ids: new ones are unique, global action id matches the feature id', () => {
    const values = [0.5, 0.5, 0.25];
    const random = () => values.shift() ?? 0.75;
    const first = newCommandId([], random);
    const second = newCommandId([{ id: first, label: '', command: '' }], random);
    expect(second).not.toBe(first);
    expect(first).toMatch(/^[a-z0-9]{1,16}$/);
    expect(commandActionId('a1')).toBe('hotkeys.cmd.a1');
  });
});
