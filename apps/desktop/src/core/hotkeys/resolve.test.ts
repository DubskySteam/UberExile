import { describe, expect, it } from 'vitest';
import { normalizeAccelerator } from './accelerator';
import { collectHotkeyActions, type HotkeyAction, resolveHotkeys, sourcesFor } from './resolve';

const action = (id: string, defaultBinding?: string): HotkeyAction => ({
  id,
  title: id,
  defaultBinding,
  sendsGameInput: false,
  run: () => {},
});

describe('normalizeAccelerator', () => {
  it('ignores case, spacing, modifier order and aliases', () => {
    expect(normalizeAccelerator('Shift + CommandOrControl+D')).toBe('ctrl+shift+d');
    expect(normalizeAccelerator('ctrl+shift+d')).toBe('ctrl+shift+d');
    expect(normalizeAccelerator('Option+Meta+F5')).toBe('alt+super+f5');
    expect(normalizeAccelerator('F9')).toBe('f9');
  });

  it('rejects empty parts, no key, two keys and repeated modifiers', () => {
    for (const bad of ['', 'Ctrl+', 'Ctrl+Shift', 'A+B', 'Ctrl+Control+A', '+']) {
      expect(normalizeAccelerator(bad)).toBeNull();
    }
  });
});

describe('collectHotkeyActions', () => {
  it('prefixes feature ids and drops duplicates after the first', () => {
    const def = { id: 'invite', title: 'Invite', sendsGameInput: true, run: () => {} };
    const ids = collectHotkeyActions(
      [action('app.toggle-overlay')],
      [{ id: 'trade-manager', hotkeyActions: [def, def] }, { id: 'dashboard' }],
    ).map((a) => a.id);
    expect(ids).toEqual(['app.toggle-overlay', 'trade-manager.invite']);
  });
});

describe('resolveHotkeys', () => {
  it('ignores user bindings for actions that no longer exist (e.g. a removed action id)', () => {
    const r = resolveHotkeys([action('item-inspector.inspect', 'Ctrl+D')], {
      'item-inspector.price-check-advanced': 'Ctrl+Alt+D',
    });
    expect(r.bindings.map((b) => b.action.id)).toEqual(['item-inspector.inspect']);
    expect(r.invalid).toEqual([]);
    expect(r.conflicts).toEqual([]);
  });
  it('uses defaults, user overrides and null = unbound', () => {
    const r = resolveHotkeys([action('a', 'F1'), action('b', 'F2'), action('c', 'F3')], {
      b: 'Ctrl+B',
      c: null,
    });
    expect(r.bindings.map((b) => [b.action.id, b.accelerator, b.source])).toEqual([
      ['a', 'F1', 'default'],
      ['b', 'Ctrl+B', 'user'],
    ]);
    expect(r.conflicts).toEqual([]);
  });

  it('skips actions without any binding', () => {
    expect(resolveHotkeys([action('a')], {}).bindings).toEqual([]);
  });

  it('reports invalid accelerators and does not bind them', () => {
    const r = resolveHotkeys([action('a', 'Ctrl+'), action('b')], { b: ' A+B ' });
    expect(r.bindings).toEqual([]);
    expect(r.invalid).toEqual([
      { actionId: 'a', accelerator: 'Ctrl+' },
      { actionId: 'b', accelerator: ' A+B ' },
    ]);
  });

  it('first action wins a conflict between defaults', () => {
    const r = resolveHotkeys([action('a', 'Ctrl+D'), action('b', 'control+d')], {});
    expect(r.bindings.map((b) => b.action.id)).toEqual(['a']);
    expect(r.conflicts).toEqual([{ key: 'ctrl+d', actionIds: ['a', 'b'], winner: 'a' }]);
  });

  it('a user binding beats a default on the same key', () => {
    const r = resolveHotkeys([action('a', 'F5'), action('b', 'F6')], { b: 'f5' });
    expect(r.bindings.map((b) => [b.action.id, b.accelerator])).toEqual([['b', 'f5']]);
    expect(r.conflicts).toEqual([{ key: 'f5', actionIds: ['a', 'b'], winner: 'b' }]);
  });

  it('trims accelerators before registering', () => {
    const r = resolveHotkeys([action('a')], { a: '  Ctrl+K ' });
    expect(r.bindings[0]?.accelerator).toBe('Ctrl+K');
  });
});

describe('dynamic hotkey actions', () => {
  it('are added after static ones with the feature prefix, from the current get()', () => {
    let list = [{ id: 'cmd.a', title: 'A', sendsGameInput: true, run: () => {} }];
    const source = {
      id: 'hotkeys',
      hotkeyActions: [{ id: 'static', title: 'S', sendsGameInput: false, run: () => {} }],
      dynamicHotkeyActions: { get: () => list, subscribe: () => () => {} },
    };
    expect(collectHotkeyActions([], [source]).map((a) => a.id)).toEqual([
      'hotkeys.static',
      'hotkeys.cmd.a',
    ]);
    list = [];
    expect(collectHotkeyActions([], [source]).map((a) => a.id)).toEqual(['hotkeys.static']);
  });
});

describe('sourcesFor', () => {
  it('keeps sources that support the game or name no games', () => {
    const sources = [
      { id: 'any' },
      { id: 'poe1-only', games: ['poe1'] as const },
      { id: 'both', games: ['poe1', 'poe2'] as const },
    ];
    expect(sourcesFor(sources, 'poe1').map((s) => s.id)).toEqual(['any', 'poe1-only', 'both']);
    expect(sourcesFor(sources, 'poe2').map((s) => s.id)).toEqual(['any', 'both']);
  });

  it('a gated source contributes no actions', () => {
    const run = () => {};
    const sources = [
      {
        id: 'sock',
        games: ['poe1'] as const,
        hotkeyActions: [{ id: 'a', title: 'A', sendsGameInput: false, run }],
      },
    ];
    expect(collectHotkeyActions([], sourcesFor(sources, 'poe2'))).toEqual([]);
    expect(collectHotkeyActions([], sourcesFor(sources, 'poe1')).map((a) => a.id)).toEqual([
      'sock.a',
    ]);
  });
});
