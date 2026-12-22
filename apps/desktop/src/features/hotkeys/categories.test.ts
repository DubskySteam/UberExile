import { describe, expect, it, vi } from 'vitest';
import {
  activeHotkeyCategory,
  COMMANDS_CATEGORY,
  hotkeyCategories,
  TRANSFER_CATEGORY,
} from './categories';

vi.mock('@/core/hotkeys', () => ({
  actionGroup: (id: string) => id.slice(0, id.indexOf('.')),
}));

const groups = {
  app: 'App',
  'item-inspector': 'Item Inspector',
  'trade-manager': 'Trade Manager',
  hotkeys: 'Hotkeys',
};
const actions = [
  { id: 'app.toggle-overlay' },
  { id: 'item-inspector.inspect' },
  { id: 'item-inspector.price' },
  { id: 'hotkeys.cmd.hideout' },
];

describe('hotkeyCategories', () => {
  it('lists groups with actions in catalog order, then commands and import/export', () => {
    const cats = hotkeyCategories(groups, actions);
    expect(cats.map((c) => c.id)).toEqual([
      'app',
      'item-inspector',
      COMMANDS_CATEGORY,
      TRANSFER_CATEGORY,
    ]);
    expect(cats[1]).toMatchObject({ kind: 'group', label: 'Item Inspector' });
    expect(cats[1]?.actionIds).toHaveLength(2);
    // The chat commands are this feature's own actions, not a group of their own.
    expect(cats[2]?.actionIds).toEqual(['hotkeys.cmd.hideout']);
    expect(cats[3]?.actionIds).toHaveLength(4);
  });

  it('picks the requested category, else the first', () => {
    const cats = hotkeyCategories(groups, actions);
    expect(activeHotkeyCategory(cats, TRANSFER_CATEGORY).kind).toBe('transfer');
    expect(activeHotkeyCategory(cats, null).id).toBe('app');
    expect(activeHotkeyCategory(cats, 'trade-manager').id).toBe('app'); // no actions → not listed
  });
});
