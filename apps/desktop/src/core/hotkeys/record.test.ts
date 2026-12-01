import { describe, expect, it } from 'vitest';
import { normalizeAccelerator } from './accelerator';
import { formatAccelerator, type KeyLike, keyName, recordKey } from './record';

const key = (code: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('recordKey', () => {
  it('modifier + letter / digit, in Ctrl, Alt, Shift order', () => {
    expect(recordKey(key('KeyD', { ctrlKey: true, shiftKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+Shift+D',
    });
    expect(recordKey(key('Digit5', { altKey: true, ctrlKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+Alt+5',
    });
  });

  it('F-keys and navigation keys work without a modifier; numpad keys need one', () => {
    expect(recordKey(key('F5'))).toEqual({ kind: 'ok', accelerator: 'F5' });
    expect(recordKey(key('F24', { shiftKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Shift+F24',
    });
    expect(recordKey(key('Numpad3', { ctrlKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+Numpad3',
    });
    expect(recordKey(key('Home'))).toEqual({ kind: 'ok', accelerator: 'Home' });
  });

  it('only modifiers held: keep listening and show them', () => {
    expect(recordKey(key('ControlLeft', { ctrlKey: true }))).toEqual({
      kind: 'pending',
      modifiers: 'Ctrl+…',
    });
    expect(recordKey(key('ShiftRight', { ctrlKey: true, shiftKey: true }))).toEqual({
      kind: 'pending',
      modifiers: 'Ctrl+Shift+…',
    });
  });

  it('Esc cancels; Esc combinations, the Windows key and chat-typing keys are rejected', () => {
    expect(recordKey(key('Escape'))).toEqual({ kind: 'cancel' });
    expect(recordKey(key('Escape', { ctrlKey: true })).kind).toBe('rejected');
    expect(recordKey(key('KeyD', { metaKey: true })).kind).toBe('rejected');
    expect(recordKey(key('KeyD')).kind).toBe('rejected');
    expect(recordKey(key('KeyD', { shiftKey: true })).kind).toBe('rejected');
    expect(recordKey(key('Space')).kind).toBe('rejected');
    expect(recordKey(key('Numpad3')).kind).toBe('rejected');
    expect(recordKey(key('KeyQ', { ctrlKey: true, altKey: true, altGraph: true })).kind).toBe(
      'rejected',
    );
    expect(recordKey(key('IntlBackslash', { ctrlKey: true })).kind).toBe('rejected');
  });

  it('every accepted accelerator normalises (the resolver understands it)', () => {
    for (const code of [
      'KeyA',
      'Digit0',
      'F12',
      'NumpadAdd',
      'BracketLeft',
      'ArrowUp',
      'PageDown',
    ]) {
      const r = recordKey(key(code, { ctrlKey: true }));
      if (r.kind !== 'ok') throw new Error(`${code} not accepted`);
      expect(normalizeAccelerator(r.accelerator)).not.toBeNull();
    }
  });
});

describe('keyName / formatAccelerator', () => {
  it('maps KeyboardEvent codes to accelerator keys', () => {
    expect(keyName('KeyQ')).toBe('Q');
    expect(keyName('Digit9')).toBe('9');
    expect(keyName('F25')).toBeNull();
    expect(keyName('Numpad7')).toBe('Numpad7');
    expect(keyName('ContextMenu')).toBeNull();
  });

  it('shows CommandOrControl as Ctrl', () => {
    expect(formatAccelerator('CommandOrControl+Shift+D')).toBe('Ctrl+Shift+D');
    expect(formatAccelerator('F5')).toBe('F5');
  });
});
