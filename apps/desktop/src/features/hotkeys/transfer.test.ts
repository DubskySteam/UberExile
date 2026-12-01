import { describe, expect, it, vi } from 'vitest';
import type { HotkeyAction } from '@/core/hotkeys';
import { EXPORT_FORMAT, exportHotkeys, importHotkeys } from './transfer';

vi.mock('@/core/hotkeys', async () => {
  // Only the pure resolver is needed; avoid loading the Tauri plugin wiring.
  const resolve = await import('@/core/hotkeys/resolve');
  return resolve;
});

const action = (id: string, defaultBinding?: string): HotkeyAction => ({
  id,
  title: id,
  defaultBinding,
  sendsGameInput: false,
  run: () => {},
});
const CATALOG = [
  action('app.toggle-overlay', 'Ctrl+Shift+Space'),
  action('item-inspector.inspect', 'Ctrl+D'),
  action('hotkeys.cmd.old', undefined),
];
const DATA = {
  bindings: { 'item-inspector.inspect': 'F2', 'hotkeys.cmd.h1': 'F3' },
  commands: [{ id: 'h1', label: 'Hideout', command: '/hideout' }],
};

describe('hotkeys import/export', () => {
  it('round-trips bindings and commands without problems', () => {
    const text = exportHotkeys(DATA);
    expect(JSON.parse(text)).toMatchObject({ format: EXPORT_FORMAT, version: 1 });
    const r = importHotkeys(text, CATALOG);
    if (!r.ok) throw new Error(r.error);
    expect(r.data).toEqual(DATA);
    expect(r.report).toEqual({
      conflicts: [],
      unknownActions: [],
      invalidCommands: [],
      invalidBindings: [],
    });
    expect(r.canApply).toBe(true);
  });

  it('reports conflicts, unknown actions and invalid commands', () => {
    const text = exportHotkeys({
      bindings: { 'hotkeys.cmd.h1': 'Ctrl+D', 'gone.action': 'F9' },
      commands: [
        { id: 'h1', label: 'Hideout', command: '/hideout' },
        { id: 'x2', label: 'Chained', command: '/hideout; /exit' },
      ],
    });
    const r = importHotkeys(text, CATALOG);
    if (!r.ok) throw new Error(r.error);
    expect(r.report.conflicts[0]?.actionIds.sort()).toEqual([
      'hotkeys.cmd.h1',
      'item-inspector.inspect',
    ]);
    expect(r.report.unknownActions).toEqual(['gone.action']);
    expect(r.report.invalidCommands).toEqual(['Chained']);
    expect(r.canApply).toBe(false);
  });

  it('an unparsable key blocks applying', () => {
    const r = importHotkeys(
      exportHotkeys({ bindings: { 'item-inspector.inspect': 'Ctrl+' }, commands: [] }),
      CATALOG,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.report.invalidBindings).toEqual([
      { actionId: 'item-inspector.inspect', accelerator: 'Ctrl+' },
    ]);
    expect(r.canApply).toBe(false);
  });

  it.each([
    ['not json', /not JSON/],
    ['{"format":"other","version":1,"bindings":{},"commands":[]}', /format/],
    [`{"format":"${EXPORT_FORMAT}","version":2,"bindings":{},"commands":[]}`, /version/],
    [`{"format":"${EXPORT_FORMAT}","version":1,"bindings":{"a":5},"commands":[]}`, /bindings\.a/],
    [
      `{"format":"${EXPORT_FORMAT}","version":1,"bindings":{},"commands":[{"id":"a","label":"","command":"/x"},{"id":"a","label":"","command":"/y"}]}`,
      /duplicate/,
    ],
  ])('invalid file %j shows a readable error', (text, error) => {
    const r = importHotkeys(text, CATALOG);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(error);
  });
});
