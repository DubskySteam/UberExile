import { describe, expect, it, vi } from 'vitest';
import { HOTKEY_QUIET_MS, handleCopiedText } from './clipboard-mode';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));

const ITEM = ['Item Class: Body Armours', 'Rarity: Unique', 'Tabula Rasa', 'Simple Robe'].join(
  '\n',
);

const deps = (since = 60_000, action: 'inspect' | 'price' = 'inspect') => ({
  game: () => 'poe1' as const,
  msSinceHotkeyCheck: () => since,
  action: () => action,
  inspect: vi.fn(),
});

describe('clipboard mode', () => {
  it('copied item text is inspected', () => {
    const d = deps();
    expect(handleCopiedText(ITEM, d)).toBe(true);
    expect(d.inspect).toHaveBeenCalledExactlyOnceWith(ITEM, 'inspect');
  });

  it('watchAction "price" prices the copied item', () => {
    const d = deps(60_000, 'price');
    handleCopiedText(ITEM, d);
    expect(d.inspect).toHaveBeenCalledExactlyOnceWith(ITEM, 'price');
  });

  it('non-item text is ignored', () => {
    const d = deps();
    expect(handleCopiedText('gg wp', d)).toBe(false);
    expect(handleCopiedText('@Some_Buyer hi', d)).toBe(false);
    expect(d.inspect).not.toHaveBeenCalled();
  });

  it("the hotkey check's own copy/restore does not trigger a second popup", () => {
    const d = deps(HOTKEY_QUIET_MS - 1);
    expect(handleCopiedText(ITEM, d)).toBe(false);
    expect(d.inspect).not.toHaveBeenCalled();
  });
});
