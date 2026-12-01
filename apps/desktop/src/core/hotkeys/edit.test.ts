import { describe, expect, it } from 'vitest';
import { previewBinding } from './edit';
import type { HotkeyAction } from './resolve';

const action = (id: string, defaultBinding?: string): HotkeyAction => ({
  id,
  title: id,
  defaultBinding,
  sendsGameInput: false,
  run: () => {},
});
const ACTIONS = [
  action('app.toggle', 'Ctrl+Shift+Space'),
  action('a.inspect', 'Ctrl+D'),
  action('a.price', 'Ctrl+Shift+D'),
];

describe('previewBinding', () => {
  it('a free key can be saved and becomes a user override', () => {
    const p = previewBinding(ACTIONS, {}, 'a.inspect', 'F2');
    expect(p).toMatchObject({ effective: 'F2', conflicts: [], canSave: true });
    expect(p.user).toEqual({ 'a.inspect': 'F2' });
  });

  it('a key used by another action conflicts and blocks saving (also with a different spelling)', () => {
    const p = previewBinding(ACTIONS, {}, 'a.inspect', 'shift+ctrl+d');
    expect(p.canSave).toBe(false);
    expect(p.conflicts[0]?.actionIds).toEqual(['a.inspect', 'a.price']);
  });

  it('clear unbinds; reset drops the override and checks the default again', () => {
    const user = { 'a.price': 'Ctrl+D', 'a.inspect': 'F2' };
    expect(previewBinding(ACTIONS, user, 'a.inspect', null)).toMatchObject({
      effective: null,
      canSave: true,
      user: { 'a.inspect': null, 'a.price': 'Ctrl+D' },
    });
    // Back to Ctrl+D while a.price uses it now: blocked.
    const reset = previewBinding(ACTIONS, user, 'a.inspect', 'default');
    expect(reset.user).toEqual({ 'a.price': 'Ctrl+D' });
    expect(reset).toMatchObject({ effective: 'Ctrl+D', canSave: false });
  });

  it('invalid accelerators and unknown actions cannot be saved', () => {
    expect(previewBinding(ACTIONS, {}, 'a.inspect', 'Ctrl+')).toMatchObject({
      invalid: true,
      canSave: false,
    });
    expect(previewBinding(ACTIONS, {}, 'nope', 'F2').canSave).toBe(false);
  });

  it('conflicts between other actions do not block this edit', () => {
    const user = { 'app.toggle': 'Ctrl+D' };
    expect(previewBinding(ACTIONS, user, 'a.price', 'F3').canSave).toBe(true);
  });
});
