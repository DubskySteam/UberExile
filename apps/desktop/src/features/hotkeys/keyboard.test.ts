import { describe, expect, it } from 'vitest';
import { freeFunctionKeys, KEYBOARD, keyLights } from './keyboard';

const width = (row: (typeof KEYBOARD)[number]) =>
  row.reduce((sum, s) => sum + ('gap' in s ? s.gap : (s.w ?? 1)), 0);

describe('KEYBOARD', () => {
  it('has six rows of the same width', () => {
    expect(KEYBOARD).toHaveLength(6);
    for (const row of KEYBOARD) expect(width(row)).toBe(15);
  });
});

describe('keyLights', () => {
  const bound = [
    { actionId: 'hotkeys.cmd.hideout', key: 'f6' },
    { actionId: 'hotkeys.cmd.trade', key: 'ctrl+f9' },
    { actionId: 'item-inspector.check', key: 'ctrl+d' },
    { actionId: 'app.toggle-overlay', key: 'ctrl+shift+space' },
  ];
  const lights = keyLights(bound, (id) => id.startsWith('hotkeys.'));

  it('lights the picked keys, alone or with modifiers, over other categories', () => {
    expect(lights.get('f6')).toBe('picked');
    expect(lights.get('f9')).toBe('pickedMod');
    expect(lights.get('ctrl')).toBe('pickedMod');
    expect(lights.get('d')).toBe('other');
    expect(lights.get('shift')).toBe('other');
    expect(lights.get('space')).toBe('other');
    expect(lights.has('f1')).toBe(false);
  });
});

describe('freeFunctionKeys', () => {
  it('names the F-keys nothing uses on their own, as ranges', () => {
    const plain = (n: number) => ({ actionId: `a.${n}`, key: `f${n}` });
    expect(freeFunctionKeys([6, 7, 8, 9, 10, 11].map(plain))).toBe('F1 to F5 and F12');
    expect(freeFunctionKeys([1, 2, 4, 6, 7, 8, 9, 10, 11, 12].map(plain))).toBe('F3 and F5');
    expect(freeFunctionKeys([{ actionId: 'a', key: 'ctrl+f6' }])).toBe('F1 to F12');
    expect(freeFunctionKeys(Array.from({ length: 12 }, (_, i) => plain(i + 1)))).toBeNull();
  });
});
