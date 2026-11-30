import { invite } from '@uberexile/domain/chat';
import { describe, expect, it, vi } from 'vitest';

const sent = vi.hoisted(() => [] as string[]);
const copies = vi.hoisted(() => [] as [boolean, boolean][]);

vi.mock('@/core/ipc', () => ({
  commands: {
    gameSendChat: async (text: string) => {
      if (sent.length > 0) throw { kind: 'Busy', message: 'another game input is still running' };
      sent.push(text);
      return null;
    },
    gameCopyItem: async (advanced: boolean, restore: boolean) => {
      copies.push([advanced, restore]);
      return advanced ? 'Rarity: Rare' : null;
    },
  },
}));

vi.mock('@/core/settings', () => ({
  useSettings: { getState: () => ({ settings: { restoreClipboard: false } }) },
}));

const { copyHoveredItem, isGameInputError, sendChat } = await import('./game-input');

describe('sendChat', () => {
  it('passes the built command through and surfaces Busy', async () => {
    await sendChat(invite('Some_Exile'));
    expect(sent).toEqual(['/invite Some_Exile']);
    const err = await sendChat(invite('Other')).catch((e: unknown) => e);
    expect(isGameInputError(err, 'Busy')).toBe(true);
    expect(isGameInputError(err, 'GameElevated')).toBe(false);
    expect(isGameInputError('nope', 'Busy')).toBe(false);
  });
});

describe('copyHoveredItem', () => {
  it('passes advanced + the restoreClipboard setting and returns the text or null', async () => {
    expect(await copyHoveredItem()).toBeNull();
    expect(await copyHoveredItem(true)).toBe('Rarity: Rare');
    expect(copies).toEqual([
      [false, false],
      [true, false],
    ]);
  });
});
