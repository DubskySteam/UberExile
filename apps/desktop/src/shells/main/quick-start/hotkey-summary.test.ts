import { describe, expect, it } from 'vitest';
import type { HotkeyAction } from '@/core/hotkeys';
import { hotkeySummary } from './hotkey-summary';

const action = (id: string, title: string, defaultBinding?: string): HotkeyAction => ({
  id,
  title,
  defaultBinding,
  sendsGameInput: false,
  run: () => {},
});

describe('hotkeySummary', () => {
  const actions = [
    action('app.toggle-overlay', 'Show or hide the overlay', 'F7'),
    action('item-inspector.price-check', 'Price check', 'CommandOrControl+D'),
    action('item-inspector.wiki', 'Open the wiki'),
    action('trade-manager.invite', 'Invite', 'CommandOrControl+Shift+I'),
  ];
  const groups = { app: 'App', 'item-inspector': 'Item Inspector', 'trade-manager': 'Trade' };

  it('lists bound actions by group with readable keys, the player’s own binding first', () => {
    expect(hotkeySummary(actions, groups, { 'item-inspector.wiki': 'Alt+W' })).toEqual([
      { title: 'App', keys: [{ title: 'Show or hide the overlay', key: 'F7' }] },
      {
        title: 'Item Inspector',
        keys: [
          { title: 'Price check', key: 'Ctrl+D' },
          { title: 'Open the wiki', key: 'Alt+W' },
        ],
      },
      { title: 'Trade', keys: [{ title: 'Invite', key: 'Ctrl+Shift+I' }] },
    ]);
  });

  it('leaves out unbound actions and groups left empty', () => {
    expect(hotkeySummary(actions, groups, { 'trade-manager.invite': null })).toEqual([
      { title: 'App', keys: [{ title: 'Show or hide the overlay', key: 'F7' }] },
      { title: 'Item Inspector', keys: [{ title: 'Price check', key: 'Ctrl+D' }] },
    ]);
  });
});
