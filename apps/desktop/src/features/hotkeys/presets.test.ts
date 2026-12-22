import { describe, expect, it } from 'vitest';
import { defaultBindings, withPresets } from './presets';

const hideout = { id: 'hideout', label: 'Hideout', command: '/hideout' };
const exit = { id: 'exit', label: 'Exit to character select', command: '/exit' };

describe('withPresets', () => {
  it('adds /hideout on F6 and /exit on F7 to a new install', () => {
    expect(withPresets([], {})).toEqual({
      commands: [hideout, exit],
      bindings: { 'hotkeys.cmd.hideout': 'F6', 'hotkeys.cmd.exit': 'F7' },
    });
  });

  it('changes nothing once both are there, even after the player rebinds them', () => {
    expect(withPresets([hideout, exit], { 'hotkeys.cmd.hideout': 'F2' })).toBeNull();
  });

  it('adds only what is missing and keeps the player’s commands and keys', () => {
    const own = { id: 'abc123', label: '', command: '/kingsmarch' };
    const out = withPresets([own, hideout], { 'hotkeys.cmd.abc123': 'F3' });
    expect(out?.commands).toEqual([own, hideout, exit]);
    expect(out?.bindings).toEqual({ 'hotkeys.cmd.abc123': 'F3', 'hotkeys.cmd.exit': 'F7' });
  });

  it('leaves a preset unbound when its key is taken', () => {
    const out = withPresets([], { 'overlays.edit-mode': 'f7' });
    expect(out?.bindings).toEqual({ 'overlays.edit-mode': 'f7', 'hotkeys.cmd.hideout': 'F6' });
  });
});

describe('defaultBindings', () => {
  it('keeps the preset commands the player still has on their keys, nothing else', () => {
    expect(defaultBindings([hideout, { id: 'x1', label: 'Trade', command: '/trade' }])).toEqual({
      'hotkeys.cmd.hideout': 'F6',
    });
    expect(defaultBindings([])).toEqual({});
  });
});
