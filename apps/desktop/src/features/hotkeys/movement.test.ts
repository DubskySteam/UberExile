import { describe, expect, it } from 'vitest';
import { movementKey } from './movement';

describe('movementKey', () => {
  it('finds W, A, S and D as the main key in PoE 2, with or without modifiers', () => {
    expect(movementKey('Alt+D', 'poe2')).toBe('D');
    expect(movementKey('CommandOrControl+Shift+w', 'poe2')).toBe('W');
    expect(movementKey('A', 'poe2')).toBe('A');
  });

  it('ignores other keys, unbound actions and PoE 1', () => {
    expect(movementKey('Alt+E', 'poe2')).toBeNull();
    expect(movementKey('F5', 'poe2')).toBeNull();
    expect(movementKey(null, 'poe2')).toBeNull();
    expect(movementKey('Alt+D', 'poe1')).toBeNull();
  });
});
